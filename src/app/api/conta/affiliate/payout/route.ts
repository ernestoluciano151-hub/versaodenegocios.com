import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
import { cleanIban, isValidIban, PAYOUT_METHODS } from '@/lib/affiliate/payout'
import { isBlocked } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { error: authError, customer } = await requireCustomer(req)
  if (authError) return authError

  const body = await req.json().catch(() => ({}))
  const { amount, method } = body

  const parsedAmount = Math.round(Number(amount) * 100) / 100
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return NextResponse.json({ error: 'O montante deve ser superior a zero.' }, { status: 400 })
  }

  if (typeof method !== 'string' || !Object.hasOwn(PAYOUT_METHODS, method)) {
    return NextResponse.json({ error: 'Escolha como quer receber.' }, { status: 400 })
  }

  // Para transferir é preciso saber para onde
  let details: { iban: string; holder: string } | undefined
  if (method === 'bank_transfer') {
    const holder = String(body.details?.holder ?? '').trim().slice(0, 120)
    if (!isValidIban(body.details?.iban)) {
      return NextResponse.json({ error: 'O IBAN não está certo. Tem de começar por AO06 e ter 25 caracteres.' }, { status: 400 })
    }
    if (holder.length < 3) {
      return NextResponse.json({ error: 'Escreva o nome do titular da conta.' }, { status: 400 })
    }
    details = { iban: cleanIban(body.details.iban), holder }
  }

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
  const payout = await prisma.$transaction(async (tx) => {
    const { count } = await tx.affiliate.updateMany({
      where: { id: affiliate.id, status: affiliate.status, balance: { gte: parsedAmount } },
      data: {
        pendingBalance: { increment: parsedAmount },
        balance: { decrement: parsedAmount },
        // Fica guardado para o próximo pedido
        ...(details ? { paymentDetails: details } : {}),
      },
    })
    if (count === 0) return null
    return tx.affiliatePayoutRequest.create({
      data: { affiliateId: affiliate.id, amount: parsedAmount, method, details, status: 'pending' },
    })
  })

  if (!payout) {
    return NextResponse.json({ error: 'Saldo insuficiente. Pediu mais do que o saldo disponível.' }, { status: 400 })
  }

  return NextResponse.json(payout, { status: 201 })
}
