import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin(req)
  if (error) return error

  const { id } = await params

  const payouts = await prisma.affiliatePayoutRequest.findMany({
    where: { affiliateId: id },
    take: 50,
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(payouts)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAdmin(req)
  if (error) return error

  const { id } = await params
  const body = await req.json()
  const { amount, method, details, notes } = body

  const parsedAmount = Math.round(Number(amount) * 100) / 100
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    return NextResponse.json({ error: 'O montante deve ser superior a zero.' }, { status: 400 })
  }

  if (!method) {
    return NextResponse.json({ error: 'O método de pagamento é obrigatório.' }, { status: 400 })
  }

  const affiliate = await prisma.affiliate.findUnique({
    where: { id },
    select: { id: true },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Afiliado não encontrado.' }, { status: 404 })
  }

  const payout = await prisma.$transaction(async (tx) => {
    const { count } = await tx.affiliate.updateMany({
      where: { id, balance: { gte: parsedAmount } },
      data: { totalPaid: { increment: parsedAmount }, balance: { decrement: parsedAmount } },
    })
    if (count === 0) return null
    return tx.affiliatePayoutRequest.create({
      data: {
        affiliateId: id,
        amount: parsedAmount,
        method,
        details: details ?? null,
        notes: notes ?? null,
        status: 'approved',
        processedAt: new Date(),
      },
    })
  })

  if (!payout) {
    return NextResponse.json({ error: 'O afiliado não tem saldo suficiente.' }, { status: 400 })
  }

  return NextResponse.json(payout, { status: 201 })
}
