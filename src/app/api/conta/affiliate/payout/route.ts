import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { error: authError, customer } = await requireCustomer(req)
  if (authError) return authError

  const body = await req.json()
  const { amount, method, details } = body

  const parsedAmount = Math.round(Number(amount) * 100) / 100
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return NextResponse.json({ error: 'O montante deve ser superior a zero.' }, { status: 400 })
  }

  if (!method) {
    return NextResponse.json({ error: 'O método de pagamento é obrigatório.' }, { status: 400 })
  }

  const affiliate = await prisma.affiliate.findUnique({
    where: { customerId: customer.id },
    select: { id: true, status: true },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Perfil de afiliado não encontrado.' }, { status: 404 })
  }

  if (affiliate.status !== 'active') {
    return NextResponse.json(
      { error: 'O seu perfil de afiliado não está activo.' },
      { status: 403 }
    )
  }

  // Verifica e desconta o saldo numa só operação: vários pedidos ao mesmo
  // tempo nunca conseguem levantar mais do que existe.
  const payout = await prisma.$transaction(async (tx) => {
    const { count } = await tx.affiliate.updateMany({
      where: { id: affiliate.id, status: 'active', balance: { gte: parsedAmount } },
      data: { pendingBalance: { increment: parsedAmount }, balance: { decrement: parsedAmount } },
    })
    if (count === 0) return null
    return tx.affiliatePayoutRequest.create({
      data: { affiliateId: affiliate.id, amount: parsedAmount, method, details: details ?? null, status: 'pending' },
    })
  })

  if (!payout) {
    return NextResponse.json({ error: 'Saldo insuficiente. Pediu mais do que o saldo disponível.' }, { status: 400 })
  }

  return NextResponse.json(payout, { status: 201 })
}
