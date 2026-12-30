import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { audit } from '@/lib/stores'
import { notifyStore } from '@/lib/stores/notices'
import { formatCurrency } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** Fecha um pedido: `pagar` (o dinheiro já foi entregue, fora da loja) ou `recusar` (volta ao saldo). */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  const actor = { userId: session.user.id, name: session.user.name || session.user.email || '' }

  const { id } = await params
  const body = await req.json().catch(() => null) as { action?: unknown; notes?: unknown } | null
  const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 300) : ''
  if (body?.action !== 'pagar' && body?.action !== 'recusar') return NextResponse.json({ error: 'Escolha pagar ou recusar.' }, { status: 400 })
  if (body.action === 'recusar' && !notes) return NextResponse.json({ error: 'Escreva o motivo, para o lojista saber porquê.' }, { status: 400 })

  const paid = body.action === 'pagar'
  const payout = await prisma.$transaction(async (tx) => {
    // Só uma pessoa consegue fechar o pedido, mesmo com dois cliques ao mesmo tempo
    const { count } = await tx.storePayout.updateMany({
      where: { id, status: { in: ['pending', 'approved'] } },
      data: { status: paid ? 'paid' : 'rejected', processedAt: new Date(), processedBy: actor.name, notes: notes || null },
    })
    if (count === 0) return null
    const row = await tx.storePayout.findUniqueOrThrow({ where: { id } })
    await tx.store.update({
      where: { id: row.storeId },
      data: { pendingBalance: { decrement: row.amount }, ...(paid ? { totalPaid: { increment: row.amount } } : { balance: { increment: row.amount } }) },
    })
    return row
  })
  if (!payout) return NextResponse.json({ error: 'Este pedido já foi tratado. Actualize a lista.' }, { status: 409 })

  const amount = formatCurrency(Number(payout.amount))
  await audit(actor, paid ? 'STORE_PAYOUT_PAID' : 'STORE_PAYOUT_REJECTED', 'StorePayout', id, { amount: Number(payout.amount), notes })
  await notifyStore(payout.storeId, {
    title: paid ? 'O seu pagamento foi feito' : 'O seu pedido de pagamento não foi aceite', tab: 'dinheiro', button: 'Ver o saldo',
    message: paid ? `Pagámos ${amount} das suas vendas.` : `Os ${amount} voltaram ao saldo. Motivo: ${notes}`,
  })
  return NextResponse.json({ ok: true })
}
