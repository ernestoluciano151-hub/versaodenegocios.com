import { NextRequest, NextResponse } from 'next/server'
import { effectiveRate } from '@/lib/affiliate/commission'
import { feeOf, isBlocked, ON_SALE, pricesOf, productsOfStore, rulesOf } from '@/lib/affiliate/stores'
import { notOwnedBy } from '@/lib/stores'
import { productHref } from '@/lib/courses/rules'
import { requireCustomer } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Produtos que este afiliado pode vender, com a comissão de cada um. */
export async function GET(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error

  const affiliate = await prisma.affiliate.findUnique({
    where: { customerId: customer.id },
    select: { code: true, status: true, stores: { where: { status: 'active', store: { active: true, ...notOwnedBy(customer.id) } }, include: { store: true } } },
  })
  if (!affiliate || isBlocked(affiliate.status)) return NextResponse.json([])

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'
  const lists = await Promise.all(affiliate.stores.map(async ({ store }) => {
    const products = await prisma.product.findMany({
      where: { AND: [ON_SALE, productsOfStore(store.id), { commissionRate: { gt: 0 } }] },
      select: { id: true, name: true, slug: true, kind: true, images: true, stock: true, price: true, salePrice: true, purchasePrice: true, commissionRate: true },
      orderBy: { name: 'asc' },
      take: 200,
    })
    // O preço de custo serve para as contas e nunca sai daqui
    return products.flatMap((p) => {
      const { price, cost } = pricesOf(p, feeOf(store))
      const rate = effectiveRate(Number(p.commissionRate), price, cost, rulesOf(store))
      if (rate <= 0) return []
      return [{
        id: p.id, name: p.name, image: p.images[0] ?? null, store: store.name, inStock: p.stock > 0,
        price, rate, amount: Math.round(price * rate) / 100,
        url: `${baseUrl}${productHref(p.kind, p.slug)}?ref=${affiliate.code}`,
      }]
    })
  }))

  return NextResponse.json(lists.flat().sort((a, b) => b.amount - a.amount))
}
