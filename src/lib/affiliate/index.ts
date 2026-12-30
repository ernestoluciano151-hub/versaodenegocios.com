import type { NextRequest } from 'next/server'
import type { CommissionStatus, OrderStatus, Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { normalizeEmail } from '@/lib/registration'
import { effectiveRate } from './commission'
import { isBlocked, pricesOf, rulesOf, storeOf } from './stores'

export const AFFILIATE_COOKIE = 'vn_aff'

const cents = (value: number) => Math.round(value * 100) / 100

interface OrderForCommission {
  orderId: string
  customerId?: string
  email?: string
  items: { productId: string; quantity: number }[]
  subtotal: number
  /** Desconto do cupão: divide-se pelos produtos na mesma proporção */
  discount: number
}

/**
 * Regista as comissões de uma encomenda, se o cliente chegou por um link de
 * afiliado (cookie definido por /api/affiliate/track).
 *
 * Só contam produtos com comissão, de lojistas que aprovaram este afiliado.
 * Fica uma comissão por lojista, com as contas produto a produto e as
 * percentagens do momento da compra.
 *
 * Nascem "pending": só entram no saldo quando a encomenda é entregue (ver
 * syncCommissionWithOrder).
 */
export async function createCommissionForOrder(req: NextRequest, order: OrderForCommission): Promise<void> {
  const code = req.cookies.get(AFFILIATE_COOKIE)?.value
  if (!code) return

  const affiliate = await prisma.affiliate.findUnique({
    where: { code },
    select: {
      id: true, customerId: true, status: true,
      customer: { select: { email: true } },
      stores: { where: { status: 'active', store: { active: true } }, include: { store: true } },
    },
  })
  if (!affiliate || isBlocked(affiliate.status) || affiliate.stores.length === 0) return

  // O afiliado não ganha comissão sobre as próprias compras, com ou sem sessão
  if (order.customerId && affiliate.customerId === order.customerId) return
  if (order.email && normalizeEmail(order.email) === normalizeEmail(affiliate.customer.email)) return

  const products = await prisma.product.findMany({
    where: { id: { in: order.items.map((i) => i.productId) } },
    select: { id: true, name: true, storeId: true, commissionRate: true, price: true, salePrice: true, purchasePrice: true },
  })
  const paidShare = order.subtotal > 0 ? Math.max(0, 1 - order.discount / order.subtotal) : 0

  for (const { store } of affiliate.stores) {
    const lines = products.filter((p) => storeOf(p) === store.id).flatMap((product) => {
      const { price, cost } = pricesOf(product)
      const quantity = order.items.filter((i) => i.productId === product.id).reduce((sum, i) => sum + i.quantity, 0)
      // Com cupão a margem encolhe: o limite conta-se sobre o que foi mesmo pago
      const rate = effectiveRate(Number(product.commissionRate ?? 0), price * paidShare, cost, rulesOf(store))
      const base = cents(price * quantity * paidShare)
      const amount = cents(base * (rate / 100))
      return amount > 0 ? [{ productId: product.id, name: product.name, quantity, base, rate, amount }] : []
    })
    if (lines.length === 0) continue

    const amount = cents(lines.reduce((sum, l) => sum + l.amount, 0))
    const base = lines.reduce((sum, l) => sum + l.base, 0)
    await prisma.affiliateCommission.create({
      data: {
        affiliateId: affiliate.id, orderId: order.orderId, storeId: store.id,
        amount, rate: cents((amount / base) * 100), items: lines, status: 'pending',
      },
    })
  }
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
