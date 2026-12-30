import type { NextRequest } from 'next/server'
import type { CommissionStatus, OrderStatus, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { normalizeEmail } from '@/lib/registration'

export const AFFILIATE_COOKIE = 'vn_aff'

/**
 * Regista a comissão de uma encomenda, se o cliente chegou por um link de
 * afiliado (cookie definido por /api/affiliate/track).
 *
 * Nasce "pending": só entra no saldo do afiliado quando a encomenda é
 * entregue (ver syncCommissionWithOrder).
 */
export async function createCommissionForOrder(
  req: NextRequest,
  params: { orderId: string; customerId?: string; email?: string; total: number },
): Promise<void> {
  const code = req.cookies.get(AFFILIATE_COOKIE)?.value
  if (!code) return

  const affiliate = await prisma.affiliate.findUnique({
    where: { code },
    select: {
      id: true, customerId: true, status: true, commissionType: true, commissionRate: true,
      customer: { select: { email: true } },
    },
  })
  if (!affiliate || affiliate.status !== 'active') return

  // O afiliado não ganha comissão sobre as próprias compras, com ou sem sessão
  if (params.customerId && affiliate.customerId === params.customerId) return
  if (params.email && normalizeEmail(params.email) === normalizeEmail(affiliate.customer.email)) return

  const rate = Number(affiliate.commissionRate)
  const amount = affiliate.commissionType === 'percentage'
    ? Math.round(params.total * (rate / 100) * 100) / 100
    : rate
  if (amount <= 0) return

  await prisma.affiliateCommission.create({
    data: { affiliateId: affiliate.id, orderId: params.orderId, amount, rate, status: 'pending' },
  })
}

/** Estado da comissão conforme o estado da encomenda. */
function commissionStatusFor(order: OrderStatus): CommissionStatus {
  if (order === 'delivered') return 'approved'
  if (order === 'cancelled' || order === 'returned') return 'cancelled'
  return 'pending'
}

/**
 * Põe a comissão de acordo com o estado actual da encomenda e acerta o saldo
 * do afiliado: soma quando é entregue, desconta se depois for cancelada,
 * devolvida ou voltar atrás. Pode ser chamada as vezes que for preciso, mesmo
 * ao mesmo tempo: só mexe no saldo quem consegue mudar o estado da comissão.
 *
 * Se o dinheiro já tiver sido pago, o saldo fica negativo e é descontado das
 * comissões seguintes.
 */
export async function syncCommissionWithOrder(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, select: { status: true } })
    if (!order) return
    const status = commissionStatusFor(order.status)

    const commissions = await tx.affiliateCommission.findMany({ where: { orderId, status: { not: status } } })
    for (const commission of commissions) {
      const counted = commission.status === 'approved' || commission.status === 'paid'
      const counts = status === 'approved'
      if (counted && counts) continue

      const { count } = await tx.affiliateCommission.updateMany({
        where: { id: commission.id, status: commission.status },
        data: { status },
      })
      if (count === 0 || counted === counts) continue

      const change = (value: Prisma.Decimal | number) => (counts ? { increment: value } : { decrement: value })
      await tx.affiliate.update({
        where: { id: commission.affiliateId },
        data: {
          totalSales: change(1) as { increment: number },
          totalEarned: change(commission.amount),
          balance: change(commission.amount),
        },
      })
    }
  })
}
