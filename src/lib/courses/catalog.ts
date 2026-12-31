import { cache } from 'react'
import type { Prisma } from '@prisma/client'
import { ON_SALE } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'
import { isPartner } from '@/lib/stores/partner'
import { LEVELS, TOPICS, type DigitalKind } from './rules'

const CARD = {
  id: true, slug: true, name: true, kind: true, images: true, price: true, salePrice: true,
  digital: { select: { author: true, topic: true, level: true, accessDays: true } },
  modules: { select: { lessons: { select: { duration: true } } } },
  _count: { select: { files: { where: { ready: true, lessonId: null } } } },
} satisfies Prisma.ProductSelect

function toCard(p: Prisma.ProductGetPayload<{ select: typeof CARD }>) {
  const lessons = p.modules.flatMap((m) => m.lessons)
  return {
    id: p.id, slug: p.slug, name: p.name, kind: p.kind as DigitalKind, image: p.images[0] ?? null, price: Number(p.price), salePrice: p.salePrice ? Number(p.salePrice) : null,
    author: p.digital?.author ?? '', topic: p.digital?.topic ?? '', level: p.digital?.level ?? '', accessDays: p.digital?.accessDays ?? null,
    lessons: lessons.length, seconds: lessons.reduce((sum, l) => sum + l.duration, 0), files: p._count.files,
  }
}
export type DigitalCardData = ReturnType<typeof toCard>

/** Cursos e infoprodutos à venda que cabem em `where`. */
export async function findDigital(where: Prisma.ProductWhereInput, take = 48): Promise<DigitalCardData[]> {
  const rows = await prisma.product.findMany({ where: { AND: [ON_SALE, { kind: { not: 'physical' } }, where] }, select: CARD, orderBy: { createdAt: 'desc' }, take })
  return rows.map(toCard)
}

export interface CatalogFilters { q: string; topic: string; level: string; order: string }

export function readFilters(params: Record<string, string | string[] | undefined>): CatalogFilters {
  const one = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 80) : '')
  const within = (value: string, list: readonly string[]) => (list.includes(value) ? value : '')
  return { q: one(params.q), topic: within(one(params.tema), TOPICS), level: within(one(params.nivel), LEVELS), order: within(one(params.ordem), ['preco', 'preco-desc']) }
}

export async function loadCatalog(kind: DigitalKind, f: CatalogFilters) {
  const has = (value: string) => ({ contains: value, mode: 'insensitive' as const })
  const [items, topics] = await Promise.all([
    findDigital({
      kind,
      ...(f.q ? { OR: [{ name: has(f.q) }, { description: has(f.q) }, { digital: { author: has(f.q) } }] } : {}),
      ...(f.topic || f.level ? { digital: { ...(f.topic ? { topic: f.topic } : {}), ...(f.level ? { level: f.level } : {}) } } : {}),
    }, 200),
    prisma.digitalProduct.groupBy({ by: ['topic'], where: { product: { ...ON_SALE, kind } }, _count: { _all: true } }),
  ])
  const cost = (c: DigitalCardData) => c.salePrice ?? c.price
  if (f.order) items.sort((a, b) => (f.order === 'preco' ? cost(a) - cost(b) : cost(b) - cost(a)))
  return { items, topics: TOPICS.filter((t) => topics.some((row) => row.topic === t)) }
}

/** Um curso ou infoproduto à venda, com o programa. O conteúdo das aulas nunca vai aqui. */
export const loadDigital = cache(async (kind: DigitalKind, slug: string) => {
  const p = await prisma.product.findFirst({
    where: { AND: [ON_SALE, { slug, kind }] },
    select: {
      ...CARD, description: true, storeId: true, store: { select: { name: true, slug: true } },
      digital: true,
      modules: {
        orderBy: { position: 'asc' },
        select: { id: true, title: true, lessons: { orderBy: { position: 'asc' }, select: { id: true, title: true, kind: true, duration: true, preview: true, _count: { select: { files: { where: { ready: true } } } } } } },
      },
      files: { where: { ready: true, lessonId: null }, select: { name: true, size: true }, orderBy: { createdAt: 'asc' } },
    },
  })
  if (!p?.digital) return null
  return {
    ...toCard(p), description: p.description, outcomes: p.digital.outcomes, certificate: p.digital.certificate,
    partner: isPartner(p.storeId) ? p.store : null, modules: p.modules, fileList: p.files,
  }
})
export type DigitalPageData = NonNullable<Awaited<ReturnType<typeof loadDigital>>>
