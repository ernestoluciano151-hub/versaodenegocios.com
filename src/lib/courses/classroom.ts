import type { Prisma } from '@prisma/client'
import { randomInt } from 'node:crypto'
import { prisma } from '@/lib/prisma'
import { validAccess } from './access'
import { refreshVideo } from './editor'
import type { DigitalKind } from './rules'
import { videoPass } from './stream'

const FILE = { where: { ready: true }, select: { id: true, name: true, size: true }, orderBy: { createdAt: 'asc' } } satisfies Prisma.Product$filesArgs

/** Curso ou infoproduto com as aulas por ordem, sem o conteúdo delas. */
export const loadClassroom = (slug: string) => prisma.product.findFirst({
  where: { slug, kind: { not: 'physical' } },
  select: {
    id: true, slug: true, name: true, kind: true, images: true, description: true, active: true, digital: true,
    files: { ...FILE, where: { ready: true, lessonId: null } },
    modules: { orderBy: { position: 'asc' }, select: { id: true, title: true, lessons: { orderBy: { position: 'asc' }, select: { id: true, title: true, kind: true, duration: true } } } },
  },
})

export type Video = { src: string } | { waiting: true } | { failed: true }

/** O que se vê numa aula. Quem chama já confirmou que a pessoa a pode abrir. */
export async function loadLesson(id: string) {
  const lesson = await prisma.courseLesson.findUnique({ where: { id }, include: { files: FILE } })
  if (!lesson) return null
  let video: Video | null = null
  if (lesson.kind === 'video') {
    const now = lesson.videoState === 'processing' ? await refreshVideo(lesson) : lesson
    if (now.videoState === 'ready' && now.videoHost && lesson.videoId) {
      const pass = await videoPass(lesson.videoId)
      video = pass ? { src: `https://${now.videoHost}/${pass}/iframe` } : { failed: true }
    } else video = now.videoState === 'processing' ? { waiting: true } : { failed: true }
  }
  return { id: lesson.id, title: lesson.title, text: lesson.text, preview: lesson.preview, files: lesson.files, video }
}

/** Tudo o que o cliente comprou, com o que já viu. O mais recente primeiro. */
export async function loadLibrary(customerId: string) {
  const [accesses, progress, certificates] = await Promise.all([
    prisma.courseAccess.findMany({
      where: { customerId, revokedAt: null },
      select: {
        productId: true, expiresAt: true, grantedAt: true,
        product: {
          select: {
            slug: true, name: true, kind: true, images: true, active: true, digital: { select: { author: true, certificate: true } }, files: { ...FILE, where: { ready: true, lessonId: null } },
            modules: { orderBy: { position: 'asc' }, select: { lessons: { orderBy: { position: 'asc' }, select: { id: true, title: true, duration: true } } } },
          },
        },
      },
      orderBy: { grantedAt: 'desc' },
    }),
    prisma.lessonProgress.findMany({ where: { customerId }, orderBy: { updatedAt: 'desc' } }),
    prisma.certificate.findMany({ where: { customerId }, select: { productId: true, code: true } }),
  ])
  const seen = new Map(progress.map((p) => [p.lessonId, p]))
  const now = new Date()
  return accesses.map(({ product, ...access }) => {
    const lessons = product.modules.flatMap((m) => m.lessons)
    const done = lessons.filter((l) => seen.get(l.id)?.done).length
    const latest = progress.find((p) => lessons.some((l) => l.id === p.lessonId))
    const lastIndex = lessons.findIndex((l) => l.id === latest?.lessonId)
    // Continua onde ficou; se já acabou essa aula, passa à primeira por ver
    const next = latest && !latest.done ? lessons[lastIndex] : lessons.slice(lastIndex + 1).find((l) => !seen.get(l.id)?.done) ?? lessons.find((l) => !seen.get(l.id)?.done) ?? lessons[0]
    return {
      productId: access.productId, slug: product.slug, name: product.name, kind: product.kind as DigitalKind, image: product.images[0] ?? null, author: product.digital?.author ?? '',
      files: product.files, lessons: lessons.length, done, percent: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
      next: next ?? null, lastSeen: latest?.updatedAt ?? null, expiresAt: access.expiresAt, expired: !!access.expiresAt && access.expiresAt <= now, onSale: product.active,
      certificate: certificates.find((c) => c.productId === access.productId)?.code ?? null,
    }
  })
}
export type LibraryItem = Awaited<ReturnType<typeof loadLibrary>>[number]

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 10 }, () => LETTERS[randomInt(LETTERS.length)]).join('')

/** Passa o certificado a quem viu todas as aulas. Devolve o código ou o que falta. */
export async function issueCertificate(customerId: string, productId: string): Promise<{ code: string } | { error: string }> {
  const known = await prisma.certificate.findUnique({ where: { customerId_productId: { customerId, productId } }, select: { code: true } })
  if (known) return known
  const access = await prisma.courseAccess.findFirst({
    where: { customerId, productId, ...validAccess() },
    select: { customer: { select: { name: true } }, product: { select: { name: true, kind: true, digital: true, modules: { select: { lessons: { select: { id: true, duration: true } } } } } } },
  })
  if (!access?.product.digital?.certificate || access.product.kind !== 'course') return { error: 'Este curso não tem certificado.' }
  const lessons = access.product.modules.flatMap((m) => m.lessons)
  const done = await prisma.lessonProgress.count({ where: { customerId, done: true, lessonId: { in: lessons.map((l) => l.id) } } })
  if (lessons.length === 0 || done < lessons.length) return { error: 'Veja primeiro todas as aulas.' }
  // Dois cliques ao mesmo tempo: fica o primeiro
  await prisma.certificate.createMany({
    data: [{
      code: newCode(), customerId, productId, customerName: access.customer.name, courseName: access.product.name, author: access.product.digital.author,
      minutes: Math.round(lessons.reduce((sum, l) => sum + l.duration, 0) / 60),
    }],
    skipDuplicates: true,
  })
  return prisma.certificate.findUniqueOrThrow({ where: { customerId_productId: { customerId, productId } }, select: { code: true } })
}
