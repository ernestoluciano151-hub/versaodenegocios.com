import { NextRequest, NextResponse } from 'next/server'
import type { AffiliateStatus } from '@prisma/client'
import { MAIN_STORE_ID } from '@/lib/affiliate/stores'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const VIEWS: Record<string, AffiliateStatus[]> = {
  pendentes: ['pending'],
  aprovados: ['active'],
  fechados: ['inactive', 'suspended'],
}

/** Afiliações da loja principal. `?estado=pendentes|aprovados|fechados` */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const statuses = VIEWS[req.nextUrl.searchParams.get('estado') ?? 'pendentes'] ?? VIEWS.pendentes
  const [affiliations, groups] = await Promise.all([
    prisma.affiliateStore.findMany({
      where: { storeId: MAIN_STORE_ID, status: { in: statuses } },
      include: {
        affiliate: {
          select: {
            code: true, status: true, totalClicks: true, totalSales: true, totalEarned: true,
            customer: { select: { name: true, email: true, phone: true, createdAt: true, ordersCount: true } },
          },
        },
      },
      orderBy: statuses[0] === 'pending' ? { createdAt: 'asc' } : { decidedAt: 'desc' },
      take: 200,
    }),
    prisma.affiliateStore.groupBy({ by: ['status'], where: { storeId: MAIN_STORE_ID }, _count: { _all: true } }),
  ])

  const count = (list: AffiliateStatus[]) => groups.filter((g) => list.includes(g.status)).reduce((sum, g) => sum + g._count._all, 0)
  return NextResponse.json({
    affiliations,
    counts: { pendentes: count(VIEWS.pendentes), aprovados: count(VIEWS.aprovados), fechados: count(VIEWS.fechados) },
  })
}
