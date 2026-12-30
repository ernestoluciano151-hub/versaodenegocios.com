import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
import { readPayout } from '@/lib/affiliate/payout'
import { isBlocked } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { error: authError, customer } = await requireCustomer(req)
  if (authError) return authError

  const payout = readPayout(await req.json().catch(() => null))
  if ('error' in payout) return NextResponse.json({ error: payout.error }, { status: 400 })
  const { amount, method, details } = payout

  const affiliate = await prisma.affiliate.findUnique({
    where: { customerId: customer.id },
    select: { id: true, status: true },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Perfil de afiliado não encontrado.' }, { status: 404 })
  }

  if (isBlocked(affiliate.status)) {
    return NextResponse.json(
      { error: 'O seu perfil de afiliado não está activo.' },
      { status: 403 }
    )
  }

  // Verifica e desconta o saldo numa só operação: vários pedidos ao mesmo
  // tempo nunca conseguem levantar mais do que existe.
  const created = await prisma.$transaction(async (tx) => {
    const { count } = await tx.affiliate.updateMany({
      where: { id: affiliate.id, status: affiliate.status, balance: { gte: amount } },
      data: {
        pendingBalance: { increment: amount },
        balance: { decrement: amount },
        // Fica guardado para o próximo pedido
        ...(details ? { paymentDetails: details } : {}),
      },
    })
    if (count === 0) return null
    return tx.affiliatePayoutRequest.create({
      data: { affiliateId: affiliate.id, amount, method, details, status: 'pending' },
    })
  })

  if (!created) {
    return NextResponse.json({ error: 'Saldo insuficiente. Pediu mais do que o saldo disponível.' }, { status: 400 })
  }

  return NextResponse.json(created, { status: 201 })
}
