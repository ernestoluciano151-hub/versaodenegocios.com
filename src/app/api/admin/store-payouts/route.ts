import { NextRequest, NextResponse } from 'next/server'
import type { PayoutRequestStatus } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Pedidos de pagamento das lojas parceiras. `?estado=pendentes` (padrão) ou `tratados`. */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const done = req.nextUrl.searchParams.get('estado') === 'tratados'
  const waitingFor: PayoutRequestStatus[] = ['pending', 'approved']
  const [payouts, waiting] = await Promise.all([
    prisma.storePayout.findMany({
      where: { status: { in: done ? ['paid', 'rejected'] : waitingFor } },
      include: { store: { select: { name: true, phone: true, owner: { select: { name: true, email: true } } } } },
      orderBy: done ? { processedAt: 'desc' } : { createdAt: 'asc' },
      take: 100,
    }),
    prisma.storePayout.aggregate({ where: { status: { in: waitingFor } }, _count: { _all: true }, _sum: { amount: true } }),
  ])
  return NextResponse.json({
    payouts: payouts.map(({ store, ...p }) => ({
      ...p, payee: { name: store.name, contact: [store.owner?.name, store.phone, store.owner?.email].filter(Boolean).join(' · ') },
    })),
    waiting: { count: waiting._count._all, amount: Number(waiting._sum.amount ?? 0) },
  })
}
