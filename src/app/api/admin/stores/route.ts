import { NextRequest, NextResponse } from 'next/server'
import type { StoreStatus } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { ON_SALE } from '@/lib/affiliate/stores'
import { PARTNER_STORE } from '@/lib/stores'

export const dynamic = 'force-dynamic'

const VIEWS: Record<string, StoreStatus[]> = {
  pendentes: ['pending'],
  abertas: ['active'],
  fechadas: ['rejected', 'suspended'],
}

/** Lojas parceiras. `?estado=pendentes|abertas|fechadas` */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const view = req.nextUrl.searchParams.get('estado') ?? ''
  const statuses = Object.hasOwn(VIEWS, view) ? VIEWS[view] : VIEWS.pendentes
  const [stores, groups, products, payouts] = await Promise.all([
    prisma.store.findMany({
      where: { ...PARTNER_STORE, status: { in: statuses } },
      include: {
        owner: { select: { name: true, email: true, createdAt: true, ordersCount: true } },
        _count: { select: { products: { where: ON_SALE }, sales: { where: { status: 'approved' } } } },
      },
      orderBy: statuses[0] === 'pending' ? { termsAcceptedAt: 'asc' } : { name: 'asc' },
      take: 200,
    }),
    prisma.store.groupBy({ by: ['status'], where: PARTNER_STORE, _count: { _all: true } }),
    prisma.product.count({ where: { reviewStatus: 'pending', deletedAt: null } }),
    prisma.storePayout.count({ where: { status: { in: ['pending', 'approved'] } } }),
  ])
  const count = (list: StoreStatus[]) => groups.filter((g) => list.includes(g.status)).reduce((sum, g) => sum + g._count._all, 0)
  return NextResponse.json({
    stores,
    counts: { pendentes: count(VIEWS.pendentes), abertas: count(VIEWS.abertas), fechadas: count(VIEWS.fechadas) },
    waiting: { produtos: products, pagamentos: payouts },
  })
}
