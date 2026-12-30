import { NextRequest, NextResponse } from 'next/server'
import { readPayout } from '@/lib/affiliate/payout'
import { prisma } from '@/lib/prisma'
import { notify, requireStore } from '@/lib/stores'
import { formatCurrency } from '@/lib/utils'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error, store } = await requireStore(req, { open: false })
  if (error) return error
  const payouts = await prisma.storePayout.findMany({ where: { storeId: store.id }, omit: { processedBy: true }, orderBy: { createdAt: 'desc' }, take: 50 })
  return NextResponse.json(payouts)
}

/** Pede para receber o saldo, todo ou em parte. */
export async function POST(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error

  const payout = readPayout(await req.json().catch(() => null))
  if ('error' in payout) return NextResponse.json({ error: payout.error }, { status: 400 })
  const { amount, method, details } = payout

  // Verifica e desconta numa só operação: dois pedidos ao mesmo tempo nunca
  // levantam mais do que existe
  const created = await prisma.$transaction(async (tx) => {
    const { count } = await tx.store.updateMany({
      where: { id: store.id, status: 'active', balance: { gte: amount } },
      data: { balance: { decrement: amount }, pendingBalance: { increment: amount }, ...(details ? { paymentDetails: details } : {}) },
    })
    return count === 0 ? null : tx.storePayout.create({ data: { storeId: store.id, amount, method, details } })
  })
  if (!created) return NextResponse.json({ error: 'Saldo insuficiente. Pediu mais do que o saldo disponível.' }, { status: 400 })

  await notify(null, 'store', { title: 'Loja à espera de pagamento', message: `${store.name} pediu ${formatCurrency(amount)}.`, route: '/admin/lojas?aba=pagamentos' })
  return NextResponse.json({ ok: true }, { status: 201 })
}
