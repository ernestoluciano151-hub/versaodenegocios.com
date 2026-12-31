import { prisma } from '@/lib/prisma'

/**
 * Deduz o stock de uma encomenda paga via Multicaixa Express (GPO) assim que
 * o pagamento é confirmado — ao contrário dos outros métodos (cash on
 * delivery, referência, transferência bancária), que só deduzem o stock
 * quando o admin marca a encomenda como "entregue" (ver
 * PATCH /api/orders/[id]).
 *
 * Chamado a partir de dois sítios que podem confirmar o pagamento GPO:
 *   - o webhook da EMIS / EasyPay / AppyPay (/api/webhooks/emis)
 *   - o polling activo da página de espera (/api/payments/verify)
 *
 * Protegido contra reprocessamento — incluindo duas confirmações a chegar
 * AO MESMO TEMPO — por um "reclamar" atómico do flag `stockDeducted`: só a
 * chamada que consegue passar o flag de false para true desconta o stock.
 * A outra fica à espera do bloqueio da linha, já vê true e sai sem mexer em
 * nada. Devolve true só quando foi esta chamada a descontar.
 */
export async function deductStockOnGpoPayment(orderId: string): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.order.updateMany({
      where: { id: orderId, stockDeducted: false },
      data: { stockDeducted: true, status: 'processing' },
    })

    if (claimed.count === 0) {
      // Stock já deduzido (confirmação repetida, ou pedido antigo criado com
      // stockDeducted = true). Só avança o estado se o pedido ainda estiver
      // à espera — nunca faz recuar um pedido já enviado/entregue.
      await tx.order.updateMany({
        where: { id: orderId, status: { in: ['awaiting_confirmation', 'confirmed'] } },
        data: { status: 'processing' },
      })
      return false
    }

    // Os cursos e infoprodutos não têm stock
    const items = await tx.orderItem.findMany({
      where: { orderId, product: { kind: 'physical' } },
      select: { productId: true, quantity: true },
    })

    for (const item of items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { stock: { decrement: item.quantity } },
      })
      await tx.inventoryMovement.create({
        data: {
          productId: item.productId,
          type: 'out',
          quantity: item.quantity,
          reference: `Pedido #${orderId.slice(-8).toUpperCase()}`,
          notes: 'Saída: pagamento Multicaixa Express confirmado (GPO)',
        },
      })
    }
    return true
  })
}
