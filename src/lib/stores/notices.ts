import { sendStoreEmail } from '@/lib/email'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { notify } from '.'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

interface StoreNotice { title: string; message: string; tab?: string; button: string }

/** Avisa o dono da loja no sino e por email. Uma falha aqui nunca estraga o resto. */
export async function notifyStore(storeId: string, { title, message, tab, button }: StoreNotice): Promise<void> {
  try {
    const store = await prisma.store.findUnique({ where: { id: storeId }, select: { owner: { select: { id: true, name: true, email: true } } } })
    if (!store?.owner) return
    const route = `/conta/loja${tab ? `?aba=${tab}` : ''}`
    await notify(store.owner.id, 'store', { title, message, route })
    await sendStoreEmail(store.owner.email, { name: store.owner.name, title, message, url: `${SITE_URL}${route}`, button })
  } catch (err) { logError(err, 'store:notice') }
}

interface Item { name: string; quantity: number; digital?: boolean }
const physical = (items: unknown) => (items as Item[]).filter((i) => !i.digital)
const digital = (items: unknown) => (items as Item[]).filter((i) => i.digital)
const listItems = (items: Item[]) => items.map((i) => (i.digital ? i.name : `${i.quantity} x ${i.name}`)).join(', ')

/** Encomenda nova com produtos de lojas parceiras: cada uma é avisada do que é seu. */
export async function notifyStoresOfOrder(orderId: string): Promise<void> {
  try {
    const sales = await prisma.storeSale.findMany({ where: { orderId }, select: { storeId: true, items: true } })
    await Promise.all(sales.map((sale) => {
      const toKeep = physical(sale.items)
      return notifyStore(sale.storeId, {
        title: 'Tem uma encomenda nova', tab: 'encomendas', button: 'Ver encomenda',
        message: toKeep.length > 0
          ? `Guarde ${listItems(toKeep)}. Avisamos quando puder preparar.`
          : `${listItems(digital(sale.items))}. Avisamos quando o cliente pagar. Não precisa de fazer nada.`,
      })
    }))
  } catch (err) { logError(err, 'store:order-notice') }
}

/** O pagamento foi confirmado: avisa os autores dos cursos e infoprodutos vendidos. */
export async function notifyStoresSold(orderId: string): Promise<void> {
  try {
    const sales = await prisma.storeSale.findMany({ where: { orderId, status: { not: 'cancelled' } }, select: { storeId: true, items: true } })
    await Promise.all(sales.filter((sale) => digital(sale.items).length > 0).map((sale) => notifyStore(sale.storeId, {
      title: 'Venda confirmada', tab: 'dinheiro', button: 'Ver o saldo',
      message: `${listItems(digital(sale.items))}. O cliente já tem acesso. O valor entra no seu saldo quando a encomenda ficar entregue.`,
    })))
  } catch (err) { logError(err, 'store:sold-notice') }
}

/**
 * Encomenda confirmada ou paga: as lojas podem preparar. Pode ser chamada de
 * vários sítios, porque cada loja só é avisada uma vez.
 */
export async function notifyStoresReady(orderId: string): Promise<void> {
  try {
    const sales = await prisma.storeSale.findMany({
      where: { orderId, status: 'pending', readyNoticeAt: null, order: { status: { in: ['confirmed', 'processing'] } } },
      select: { id: true, storeId: true, items: true },
    })
    await Promise.all(sales.filter((sale) => physical(sale.items).length > 0).map(async (sale) => {
      const { count } = await prisma.storeSale.updateMany({ where: { id: sale.id, readyNoticeAt: null }, data: { readyNoticeAt: new Date() } })
      if (count === 0) return
      await notifyStore(sale.storeId, {
        title: 'Já pode preparar uma encomenda', message: `Prepare ${listItems(physical(sale.items))} e avise-nos quando estiver pronto. Nós vamos buscar e entregamos ao cliente.`,
        tab: 'encomendas', button: 'Ver encomenda',
      })
    }))
  } catch (err) { logError(err, 'store:ready-notice') }
}
