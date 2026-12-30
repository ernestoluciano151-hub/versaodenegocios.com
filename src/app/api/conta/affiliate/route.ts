import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
import { affiliateLink, getMainStore, isBlocked, ON_SALE, productsOfStore } from '@/lib/affiliate/stores'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { notOwnedBy } from '@/lib/stores'

export const dynamic = 'force-dynamic'

/**
 * Tudo o que a página de afiliado precisa. `profile` é null para quem ainda
 * não pediu nenhuma afiliação; `stores` traz sempre os lojistas disponíveis.
 */
export async function GET(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error

  try {
    await getMainStore()
    const [affiliate, stores] = await Promise.all([
      prisma.affiliate.findUnique({
        where: { customerId: customer.id },
        omit: { notes: true },
        include: {
          commissions: { orderBy: { createdAt: 'desc' }, take: 20 },
          links: { where: { active: true }, orderBy: { createdAt: 'desc' } },
          payoutRequests: { orderBy: { createdAt: 'desc' }, take: 10, omit: { processedBy: true } },
          stores: { select: { storeId: true, status: true, reason: true, decidedAt: true, createdAt: true } },
        },
      }),
      prisma.store.findMany({ where: { active: true, ...notOwnedBy(customer.id) }, select: { id: true, name: true, description: true, affiliatesOpen: true }, orderBy: { createdAt: 'asc' } }),
    ])

    const [counts, awaiting] = await Promise.all([
      Promise.all(stores.map((s) => prisma.product.count({ where: { AND: [ON_SALE, productsOfStore(s.id), { commissionRate: { gt: 0 } }] } }))),
      affiliate
        ? prisma.affiliateCommission.aggregate({ where: { affiliateId: affiliate.id, status: 'pending' }, _sum: { amount: true } })
        : null,
    ])

    const { stores: affiliations, ...profile } = affiliate ?? { stores: [] }
    return NextResponse.json({
      profile: affiliate
        ? {
            ...profile,
            // Montado sempre com o domínio actual: o que ficou gravado pode ser antigo
            link: affiliateLink(affiliate.code),
            blocked: isBlocked(affiliate.status),
            // Encomendas ainda por entregar: não entram no saldo
            awaitingAmount: Number(awaiting?._sum.amount ?? 0),
          }
        : null,
      stores: stores.map((store, i) => ({
        ...store,
        products: counts[i],
        affiliation: affiliations.find((a) => a.storeId === store.id) ?? null,
      })),
    })
  } catch (err) {
    logError(err, 'conta:affiliate')
    return NextResponse.json({ error: 'Não conseguimos carregar a sua conta de afiliado.' }, { status: 500 })
  }
}
