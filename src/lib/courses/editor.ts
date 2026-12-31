import { NextResponse, type NextRequest } from 'next/server'
import { Prisma } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { MAIN_STORE_ID, productsOfStore } from '@/lib/affiliate/stores'
import { getCustomerSession } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'
import { audit, notify, refreshStoreProducts, requireStore, type Actor } from '@/lib/stores'
import { slugify } from '@/lib/utils'
import { validAccess } from './access'
import { deleteStoredFiles, filesReady } from './files'
import {
  DIGITAL_CATEGORY, digitalChanged, MAX_LESSONS, MAX_MODULES, missingToSell, SECTION, type DigitalInput, type DigitalKind,
} from './rules'
import { deleteVideo, streamReady, videoInfo } from './stream'

/**
 * Quem está a editar. A equipa trata dos cursos da VN Commerce; o dono de uma
 * loja trata só dos seus. A loja nunca vem do pedido.
 */
export interface Editor { store: { id: string; name: string } | null; actor: Actor }

export async function requireEditor(req: NextRequest): Promise<{ error: Response; editor: null } | { error: null; editor: Editor }> {
  if (await getCustomerSession(req)) {
    const { error, store, customer } = await requireStore(req)
    return error ? { error, editor: null } : { error: null, editor: { store: { id: store.id, name: store.name }, actor: { userId: null, name: customer.name } } }
  }
  const { error, session } = await requirePermission('canEditProducts', req)
  if (error) return { error, editor: null }
  return { error: null, editor: { store: null, actor: { userId: session.user.id, name: session.user.name || session.user.email || '' } } }
}

export const mine = (editor: Editor): Prisma.ProductWhereInput =>
  ({ AND: [productsOfStore(editor.store?.id ?? MAIN_STORE_ID), { kind: { not: 'physical' }, deletedAt: null }] })

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status })
export const notFound = () => fail('Não encontrámos esse curso ou infoproduto.', 404)

export type EditorStatus = 'rascunho' | 'revisao' | 'corrigir' | 'pausa' | 'venda'

const statusOf = (p: { storeId: string | null; reviewStatus: string | null; active: boolean; paused: boolean }): EditorStatus => {
  if (p.reviewStatus === 'pending') return 'revisao'
  if (p.reviewStatus === 'rejected') return 'corrigir'
  if (p.active) return 'venda'
  return p.paused || p.reviewStatus === 'approved' ? 'pausa' : 'rascunho'
}

const CARD = {
  id: true, slug: true, name: true, kind: true, images: true, price: true, salePrice: true, storeId: true, active: true, paused: true,
  reviewStatus: true, reviewReason: true,
} satisfies Prisma.ProductSelect

const num = (value: Prisma.Decimal | null) => (value === null ? null : Number(value))

export async function listDigital(editor: Editor) {
  const [products, students] = await Promise.all([
    prisma.product.findMany({ where: mine(editor), select: { ...CARD, _count: { select: { files: { where: { ready: true, lessonId: null } } } }, modules: { select: { _count: { select: { lessons: true } } } } }, orderBy: { createdAt: 'desc' } }),
    prisma.courseAccess.groupBy({ by: ['productId'], where: { product: mine(editor), ...validAccess() }, _count: { _all: true } }),
  ])
  return products.map((p) => ({
    id: p.id, slug: p.slug, name: p.name, kind: p.kind as DigitalKind, image: p.images[0] ?? null, price: Number(p.price), salePrice: num(p.salePrice),
    status: statusOf(p), reason: p.reviewReason, lessons: p.modules.reduce((sum, m) => sum + m._count.lessons, 0), files: p._count.files,
    students: students.find((s) => s.productId === p.id)?._count._all ?? 0,
  }))
}
export type DigitalCard = Awaited<ReturnType<typeof listDigital>>[number]

const FILE = { id: true, name: true, size: true, ready: true } satisfies Prisma.DigitalFileSelect
const loadDetail = (editor: Editor, id: string) => prisma.product.findFirst({
  where: { AND: [{ id }, mine(editor)] },
  select: {
    ...CARD, description: true, digital: true,
    modules: { orderBy: { position: 'asc' }, include: { lessons: { orderBy: { position: 'asc' }, include: { files: { select: FILE, orderBy: { createdAt: 'asc' } } } } } },
    files: { where: { lessonId: null }, select: FILE, orderBy: { createdAt: 'asc' } },
    _count: { select: { accesses: { where: { revokedAt: null } } } },
  },
})

/** Tudo o que o editor mostra. Aproveita para ver se os vídeos já estão prontos. */
export async function digitalDetail(editor: Editor, id: string) {
  const product = await loadDetail(editor, id)
  if (!product?.digital) return null
  const lessons = product.modules.flatMap((m) => m.lessons)
  await Promise.all(lessons.filter((l) => l.videoState === 'processing').map(async (l) => Object.assign(l, await refreshVideo(l))))
  const kind = product.kind as DigitalKind
  const { digital } = product
  return {
    id: product.id, slug: product.slug, kind, status: statusOf(product), reason: product.reviewReason, students: product._count.accesses,
    partner: !!editor.store, videos: streamReady(), uploads: filesReady(),
    missing: missingToSell(kind, { images: product.images, lessons, files: product.files }),
    details: {
      name: product.name, description: product.description, images: product.images, price: Number(product.price), salePrice: num(product.salePrice),
      author: digital.author, topic: digital.topic, level: digital.level ?? '', outcomes: digital.outcomes, accessDays: digital.accessDays, certificate: digital.certificate,
    } satisfies DigitalInput,
    modules: product.modules.map((m) => ({
      id: m.id, title: m.title,
      lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, kind: l.kind, text: l.text ?? '', preview: l.preview, videoState: l.videoState, duration: l.duration, files: l.files })),
    })),
    files: product.files,
  }
}
export type DigitalDetail = NonNullable<Awaited<ReturnType<typeof digitalDetail>>>

/** Pergunta à Cloudflare como está o vídeo e guarda a resposta. */
export async function refreshVideo<T extends { id: string; videoId: string | null; videoState: string; videoHost: string | null; duration: number }>(lesson: T) {
  const info = lesson.videoId ? await videoInfo(lesson.videoId) : null
  const now = { videoState: info?.state ?? lesson.videoState, videoHost: info?.host ?? lesson.videoHost, duration: info?.duration || lesson.duration } as Pick<Prisma.CourseLessonGetPayload<object>, 'videoState' | 'videoHost' | 'duration'>
  // Sem o endereço do leitor ainda não se consegue ver
  if (now.videoState === 'ready' && !now.videoHost) now.videoState = 'processing'
  if (info) await prisma.courseLesson.updateMany({ where: { id: lesson.id, videoId: lesson.videoId }, data: now })
  return now
}

export async function createDigital(editor: Editor, kind: DigitalKind, input: DigitalInput): Promise<string> {
  const { author, topic, level, outcomes, accessDays, certificate, ...product } = input
  const base = slugify(product.name).slice(0, 80) || SECTION[kind].one
  for (let attempt = 0; ; attempt++) {
    const code = Math.random().toString(36).slice(2, 8).padEnd(6, '0')
    try {
      const { id } = await prisma.product.create({
        data: {
          ...product, kind, brand: author, condition: 'Digital', originCountry: '', categoryId: DIGITAL_CATEGORY,
          // Um por pessoa. Copiar não custa nada, mas zero lia-se como "custo por saber"
          // nas comissões dos afiliados
          stock: 1, minStock: 0, purchasePrice: 1,
          slug: attempt === 0 ? base : `${base}-${code}`, sku: `DG-${code.toUpperCase()}`,
          storeId: editor.store?.id ?? null, active: false, visibility: 'hidden',
          digital: { create: { author, topic, level: level || null, outcomes, accessDays, certificate } },
        },
        select: { id: true },
      })
      return id
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002' || attempt >= 5) throw err
    }
  }
}

/** Guarda a página de venda. Devolve se saiu da venda à espera de revisão. */
export async function updateDigital(editor: Editor, current: DigitalDetail, input: DigitalInput): Promise<boolean> {
  const { author, topic, level, outcomes, accessDays, certificate, ...product } = input
  const review = !!editor.store && ['venda', 'pausa'].includes(current.status) && digitalChanged(current.details, input)
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id: current.id }, data: { ...product, brand: author, ...(review ? { reviewStatus: 'pending' as const, reviewReason: null } : {}) } })
    await tx.digitalProduct.update({ where: { productId: current.id }, data: { author, topic, level: level || null, outcomes, accessDays, certificate } })
    if (editor.store) await refreshStoreProducts(tx, editor.store.id)
  })
  if (review) await askReview(editor, input.name)
  return review
}

const askReview = (editor: Editor, name: string) =>
  notify(null, 'store', { title: 'Curso ou infoproduto por rever', message: `${editor.store?.name}: ${name}.`, route: '/admin/lojas?aba=produtos' })

/** `vender` põe à venda (nas lojas parceiras, envia para revisão); `pausar` tira. */
export async function setSelling(editor: Editor, current: DigitalDetail, selling: boolean): Promise<string> {
  if (selling && current.missing) return current.missing
  if (!editor.store) {
    await prisma.product.update({ where: { id: current.id }, data: { active: selling, visibility: selling ? 'visible' : 'hidden', paused: !selling } })
    await audit(editor.actor, selling ? 'DIGITAL_ON_SALE' : 'DIGITAL_PAUSED', 'Product', current.id, {})
    return ''
  }
  const storeId = editor.store.id
  const approved = current.status === 'venda' || current.status === 'pausa'
  if (!approved && !selling) return 'Ainda não está à venda.'
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id: current.id }, data: approved ? { paused: !selling } : { reviewStatus: 'pending', reviewReason: null, paused: false } })
    await refreshStoreProducts(tx, storeId)
  })
  if (!approved && current.status !== 'revisao') await askReview(editor, current.details.name)
  return ''
}

/** Sai da venda para sempre. Quem já comprou continua a ver. */
export async function removeDigital(editor: Editor, current: DigitalDetail): Promise<void> {
  await prisma.product.update({ where: { id: current.id }, data: { deletedAt: new Date(), active: false, visibility: 'archived' } })
  await audit(editor.actor, 'DIGITAL_REMOVED', 'Product', current.id, { name: current.details.name, students: current.students })
  if (current.students > 0) return
  // Ninguém comprou: não vale a pena continuar a guardar vídeos e ficheiros
  const lessons = await prisma.courseLesson.findMany({ where: { module: { productId: current.id } }, select: { videoId: true, nextVideoId: true } })
  const files = await prisma.digitalFile.findMany({ where: { productId: current.id }, select: { id: true } })
  await prisma.$transaction([prisma.courseModule.deleteMany({ where: { productId: current.id } }), prisma.digitalFile.deleteMany({ where: { productId: current.id } })])
  await Promise.all(lessons.flatMap((l) => [l.videoId, l.nextVideoId]).map((id) => (id ? deleteVideo(id) : null)))
  await deleteStoredFiles(files.map((f) => f.id))
}

/** Um autor não pode tirar o que já vendeu: pode trocar, mas não apagar. */
export const soldError = (editor: Editor, current: DigitalDetail, what: string) =>
  editor.store && current.students > 0 ? `Já há quem tenha comprado. Pode trocar ${what}, mas não apagar. Se for preciso, fale connosco.` : ''

/** Aulas mudadas num curso já à venda: a equipa é avisada, uma vez até abrir o aviso. */
export async function noteContentChange(editor: Editor, current: DigitalDetail): Promise<void> {
  if (!editor.store || current.status !== 'venda') return
  const title = 'Conteúdo mudado num curso à venda'
  const message = `${editor.store.name} mudou o conteúdo de ${current.details.name}.`
  if (await prisma.notification.count({ where: { customerId: null, type: 'store', title, message, read: false } }) > 0) return
  await notify(null, 'store', { title, message, route: `/membros/${current.slug}` })
}

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

/** Alterações aos módulos e às aulas. Devolve o problema, ou vazio se ficou feito. */
export async function changeContent(editor: Editor, current: DigitalDetail, body: Record<string, unknown> | null): Promise<string> {
  if (current.kind !== 'course') return 'Um infoproduto não tem aulas.'
  const title = text(body?.title, 120).replace(/\s+/g, ' ')
  const chapter = current.modules.find((m) => m.id === body?.moduleId)
  const lesson = current.modules.flatMap((m) => m.lessons).find((l) => l.id === body?.lessonId)
  const home = current.modules.find((m) => m.lessons.some((l) => l.id === lesson?.id))

  switch (body?.action) {
    case 'novo-modulo': {
      if (title.length < 2) return 'Escreva o nome do módulo.'
      if (current.modules.length >= MAX_MODULES) return `Pode ter até ${MAX_MODULES} módulos.`
      const last = await prisma.courseModule.aggregate({ where: { productId: current.id }, _max: { position: true } })
      await prisma.courseModule.create({ data: { productId: current.id, title, position: (last._max.position ?? -1) + 1 } })
      return ''
    }
    case 'nome-modulo':
      if (!chapter) return 'Não encontrámos esse módulo.'
      if (title.length < 2) return 'Escreva o nome do módulo.'
      await prisma.courseModule.update({ where: { id: chapter.id }, data: { title } })
      return ''
    case 'apagar-modulo':
      if (!chapter) return ''
      if (chapter.lessons.length > 0) return 'Apague ou mude primeiro as aulas deste módulo.'
      await prisma.courseModule.delete({ where: { id: chapter.id } })
      return ''
    case 'mover-modulo': {
      const order = moved(current.modules.map((m) => m.id), module?.id, body.up === true)
      await prisma.$transaction(order.map((id, position) => prisma.courseModule.update({ where: { id }, data: { position } })))
      return ''
    }
    case 'guardar-aula': {
      const kind = body.kind === 'video' ? 'video' as const : 'text' as const
      const data = { title, text: text(body.text, 40_000) || null, preview: body.preview === true }
      if (title.length < 2) return 'Escreva o nome da aula.'
      if (lesson) {
        await prisma.courseLesson.update({ where: { id: lesson.id }, data })
        return ''
      }
      if (!chapter) return 'Não encontrámos esse módulo.'
      if (current.modules.reduce((sum, m) => sum + m.lessons.length, 0) >= MAX_LESSONS) return `Pode ter até ${MAX_LESSONS} aulas.`
      const last = await prisma.courseLesson.aggregate({ where: { moduleId: chapter.id }, _max: { position: true } })
      await prisma.courseLesson.create({ data: { ...data, kind, moduleId: chapter.id, position: (last._max.position ?? -1) + 1 } })
      return ''
    }
    case 'mover-aula': {
      if (!home) return ''
      const order = moved(home.lessons.map((l) => l.id), lesson?.id, body.up === true)
      await prisma.$transaction(order.map((id, position) => prisma.courseLesson.update({ where: { id }, data: { position } })))
      return ''
    }
    case 'apagar-aula': {
      if (!lesson) return ''
      const problem = soldError(editor, current, 'a aula')
      if (problem) return problem
      const { videoId, nextVideoId } = await prisma.courseLesson.delete({ where: { id: lesson.id }, select: { videoId: true, nextVideoId: true } })
      for (const id of [videoId, nextVideoId]) if (id) await deleteVideo(id)
      await deleteStoredFiles(lesson.files.map((f) => f.id))
      return ''
    }
    default:
      return 'Não percebemos o que quer mudar.'
  }
}

/** A mesma lista com um elemento um lugar para cima ou para baixo. */
function moved(ids: string[], id: string | undefined, up: boolean): string[] {
  const from = ids.indexOf(id ?? '')
  const to = up ? from - 1 : from + 1
  if (from < 0 || to < 0 || to >= ids.length) return ids
  const list = [...ids];
  [list[from], list[to]] = [list[to], list[from]]
  return list
}
