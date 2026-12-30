import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { formatCurrency } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/**
 * Fecha um pedido de pagamento: `pagar` (o dinheiro já foi entregue ao
 * afiliado, fora da loja) ou `recusar` (o valor volta ao saldo).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const { id } = await params
  const body = await req.json().catch(() => null) as { action?: string; notes?: unknown } | null
  const action = body?.action
  const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 300) : ''
  if (action !== 'pagar' && action !== 'recusar') {
    return NextResponse.json({ error: 'Escolha pagar ou recusar.' }, { status: 400 })
  }
  if (action === 'recusar' && !notes) {
    return NextResponse.json({ error: 'Escreva o motivo, para o afiliado saber porquê.' }, { status: 400 })
  }

  const paid = action === 'pagar'
  const payout = await prisma.$transaction(async (tx) => {
    // Só uma pessoa consegue fechar o pedido, mesmo com dois cliques ao mesmo tempo
    const { count } = await tx.affiliatePayoutRequest.updateMany({
      where: { id, status: { in: ['pending', 'approved'] } },
      data: {
        status: paid ? 'paid' : 'rejected',
        processedAt: new Date(),
        processedBy: session.user.name || session.user.email,
        notes: notes || null,
      },
    })
    if (count === 0) return null

    const request = await tx.affiliatePayoutRequest.findUniqueOrThrow({
      where: { id },
      include: { affiliate: { select: { customerId: true } } },
    })
    await tx.affiliate.update({
      where: { id: request.affiliateId },
      data: {
        pendingBalance: { decrement: request.amount },
        ...(paid ? { totalPaid: { increment: request.amount } } : { balance: { increment: request.amount } }),
      },
    })
    await tx.auditLog.create({
      data: {
        userId: session.user.id,
        action: paid ? 'AFFILIATE_PAYOUT_PAID' : 'AFFILIATE_PAYOUT_REJECTED',
        entity: 'AffiliatePayoutRequest',
        entityId: id,
        newData: { amount: Number(request.amount), notes },
      },
    })
    return request
  })

  if (!payout) {
    return NextResponse.json({ error: 'Este pedido já foi tratado. Actualize a lista.' }, { status: 409 })
  }

  const amount = formatCurrency(Number(payout.amount))
  try {
    await prisma.notification.create({
      data: {
        customerId: payout.affiliate.customerId,
        type: 'affiliate_payout',
        title: paid ? 'O seu pagamento foi feito' : 'O seu pedido de pagamento não foi aceite',
        message: paid ? `Pagámos ${amount} da sua comissão.` : `Os ${amount} voltaram ao seu saldo. Motivo: ${notes}`,
      },
    })
  } catch (err) { logError(err, 'affiliate-payout:notification') }

  return NextResponse.json({ ok: true })
}
