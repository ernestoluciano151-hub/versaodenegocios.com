import type { CommissionStatus, OrderStatus } from '@prisma/client'
import { syncCommissions } from '@/lib/affiliate'
import { prisma } from '@/lib/prisma'
import { syncStoreSales } from '@/lib/stores/sales'

function statusFor(order: OrderStatus): CommissionStatus {
  if (order === 'delivered') return 'approved'
  if (order === 'cancelled' || order === 'returned') return 'cancelled'
  return 'pending'
}

/**
 * Acerta tudo o que se ganha com uma encomenda (comissões dos afiliados e
 * vendas das lojas parceiras) com o estado dela. Tem de ser chamada sempre que
 * o estado muda. Pode repetir-se, mesmo ao mesmo tempo, sem contar duas vezes.
 */
export async function syncEarningsWithOrder(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } })
    if (!order) return
    const status = statusFor(order.status)
    await syncCommissions(tx, orderId, status)
    await syncStoreSales(tx, orderId, status)
  })
}
