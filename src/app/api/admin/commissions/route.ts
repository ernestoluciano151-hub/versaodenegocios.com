import { NextRequest, NextResponse } from 'next/server'
import { commissionError, effectiveRate, recommendCommission } from '@/lib/affiliate/commission'
import { getMainStore, ON_SALE, pricesOf, productsOfStore, rulesOf } from '@/lib/affiliate/stores'
import { requirePermission } from '@/lib/admin-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const DAY = 86_400_000
const SELECT = {
  id: true, name: true, images: true, stock: true, createdAt: true,
  price: true, salePrice: true, purchasePrice: true, commissionRate: true,
  category: { select: { name: true } },
} as const

/** Produtos à venda da loja, com a comissão actual e a recomendada. */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const store = await getMainStore()
  const rules = rulesOf(store)
  const products = await prisma.product.findMany({
    where: { AND: [ON_SALE, productsOfStore(store.id)] },
    select: SELECT,
    orderBy: { name: 'asc' },
  })
  const sales = await prisma.orderItem.groupBy({
    by: ['productId'],
    where: {
      productId: { in: products.map((p) => p.id) },
      order: { createdAt: { gte: new Date(Date.now() - 60 * DAY) }, status: { notIn: ['cancelled', 'returned'] } },
    },
    _sum: { quantity: true },
  })
  const sold = new Map(sales.map((s) => [s.productId, s._sum.quantity ?? 0]))

  return NextResponse.json({
    rules,
    affiliatesOpen: store.affiliatesOpen,
    products: products.map((p) => {
      const { price, cost } = pricesOf(p)
      const rate = p.commissionRate === null ? null : Number(p.commissionRate)
      return {
        id: p.id, name: p.name, image: p.images[0] ?? null, category: p.category.name, stock: p.stock,
        price, cost, rate,
        // Menor que `rate` se o preço ou o custo mudaram depois de ser escolhida
        effective: effectiveRate(rate, price, cost, rules),
        recommendation: recommendCommission({
          price, cost, stock: p.stock,
          recentSales: sold.get(p.id) ?? 0,
          ageDays: Math.floor((Date.now() - p.createdAt.getTime()) / DAY),
        }, rules),
      }
    }),
  })
}

/** Guarda comissões: `{ items: [{ productId, rate }] }`. `rate: null` tira o produto do programa. */
export async function PATCH(req: NextRequest) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const body = await req.json().catch(() => null) as { items?: unknown } | null
  const items = Array.isArray(body?.items) ? body.items as { productId?: unknown; rate?: unknown }[] : []
  if (items.length === 0 || items.length > 500) return NextResponse.json({ error: 'Não há comissões para guardar.' }, { status: 400 })

  const store = await getMainStore()
  const rules = rulesOf(store)
  const products = await prisma.product.findMany({
    where: { AND: [{ id: { in: items.map((i) => String(i?.productId)) }, deletedAt: null }, productsOfStore(store.id)] },
    select: { id: true, price: true, salePrice: true, purchasePrice: true, commissionRate: true },
  })
  const byId = new Map(products.map((p) => [p.id, p]))

  // Valida tudo antes de gravar: ou entram todas, ou nenhuma
  const errors: Record<string, string> = {}
  const changes: { id: string; from: number | null; to: number | null }[] = []
  for (const item of items) {
    const id = String(item?.productId)
    const product = byId.get(id)
    if (!product) { errors[id] = 'Produto não encontrado.'; continue }
    const rate = item.rate === null ? null : typeof item.rate === 'number' ? item.rate : NaN
    const { price, cost } = pricesOf(product)
    const problem = rate === null ? '' : commissionError(rate, price, cost, rules)
    if (problem) errors[id] = problem
    else changes.push({ id, from: product.commissionRate === null ? null : Number(product.commissionRate), to: rate })
  }
  if (Object.keys(errors).length > 0) {
    return NextResponse.json({ error: 'Há comissões fora das regras.', errors }, { status: 400 })
  }

  await prisma.$transaction(changes.map((c) => prisma.product.update({ where: { id: c.id }, data: { commissionRate: c.to } })))
  try {
    await prisma.auditLog.create({
      data: { userId: session.user.id, action: 'UPDATE_COMMISSIONS', entity: 'Store', entityId: store.id, newData: { changes } },
    })
  } catch (err) { logError(err, 'commissions:audit') }

  return NextResponse.json({ ok: true, saved: changes.length })
}
