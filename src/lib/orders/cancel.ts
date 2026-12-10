import { prisma } from '@/lib/prisma'
import { logError } from '@/lib/logger'
import { revokePointsForOrder } from '@/lib/loyalty'
import { cancelCommissionForOrder } from '@/lib/affiliate'

/**
 * Cancela um pedido que NUNCA chegou a ser pago (pagamento online recusado,
 * cancelado ou expirado) e desfaz tudo o que o checkout gravou ao criá-lo:
 *   - uso do cupão (usedCount e CouponUsage)
 *   - estatísticas do cliente (totalSpent / ordersCount)
 *   - pontos de fidelização atribuídos
 *   - comissão de afiliado
 *
 * Só actua se o pedido ainda estiver à espera (awaiting_confirmation /
 * confirmed) e sem stock descontado — nunca toca num pedido pago, já
 * enviado ou já cancelado. Pode ser chamado várias vezes (webhook repetido,
 * tarefa de expiração) sem desfazer nada duas vezes: só a chamada que
 * consegue mudar o estado para "cancelled" faz as reversões.
 * Devolve true se foi esta chamada a cancelar.
 */
export async function cancelUnpaidOrder(orderId: string): Promise<boolean> {
  const cancelled = await prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: {
        id: orderId,
        status: { in: ['awaiting_confirmation', 'confirmed'] },
        stockDeducted: false,
      },
      data: { status: 'cancelled' },
    })
    if (claimed.count === 0) return false

    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { customerId: true, total: true },
    })

    const usages = await tx.couponUsage.findMany({
      where: { orderId },
      select: { couponId: true },
    })
    for (const usage of usages) {
      await tx.coupon.update({
        where: { id: usage.couponId },
        data: { usedCount: { decrement: 1 } },
      })
    }
    if (usages.length > 0) {
      await tx.couponUsage.deleteMany({ where: { orderId } })
    }

    if (order?.customerId) {
      await tx.customer.update({
        where: { id: order.customerId },
        data: {
          totalSpent: { decrement: order.total },
          ordersCount: { decrement: 1 },
        },
      })
    }
    return true
  })

  // Pontos e comissão: best-effort, fora da transacção (as funções já são
  // idempotentes e não podem bloquear o cancelamento em si).
  if (cancelled) {
    try { await revokePointsForOrder(orderId) } catch (err) { logError(err, 'orders:cancel-unpaid:revoke-points') }
    try { await cancelCommissionForOrder(orderId) } catch (err) { logError(err, 'orders:cancel-unpaid:cancel-commission') }
  }
  return cancelled
}
