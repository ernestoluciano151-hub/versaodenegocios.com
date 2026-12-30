import { NextRequest, NextResponse } from 'next/server'
import type { PayoutRequestStatus, Prisma } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Pedidos de pagamento dos afiliados. `?estado=pendentes` (padrão) ou `tratados`. */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const done = req.nextUrl.searchParams.get('estado') === 'tratados'
  const statuses: PayoutRequestStatus[] = done ? ['paid', 'rejected'] : ['pending', 'approved']
  const where: Prisma.AffiliatePayoutRequestWhereInput = { status: { in: statuses } }

  const [payouts, waiting] = await Promise.all([
    prisma.affiliatePayoutRequest.findMany({
      where,
      include: { affiliate: { select: { customer: { select: { name: true, email: true, phone: true } } } } },
      // Pendentes: quem pediu primeiro aparece primeiro
      orderBy: done ? { processedAt: 'desc' } : { createdAt: 'asc' },
      take: 100,
    }),
    prisma.affiliatePayoutRequest.aggregate({
      where: { status: { in: ['pending', 'approved'] } },
      _count: { _all: true },
      _sum: { amount: true },
    }),
  ])

  return NextResponse.json({
    payouts: payouts.map(({ affiliate: { customer }, ...p }) => ({
      ...p, payee: { name: customer.name, contact: [customer.phone, customer.email].filter(Boolean).join(' · ') },
    })),
    waiting: { count: waiting._count._all, amount: Number(waiting._sum.amount ?? 0) },
  })
}
