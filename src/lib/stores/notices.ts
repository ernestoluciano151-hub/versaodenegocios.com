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

const listItems = (items: unknown) => (items as { name: string; quantity: number }[]).map((i) => `${i.quantity} x ${i.name}`).join(', ')

/** Encomenda nova com produtos de lojas parceiras: cada uma é avisada do que é seu. */
export async function notifyStoresOfOrder(orderId: string): Promise<void> {
  try {
    const sales = await prisma.storeSale.findMany({ where: { orderId }, select: { storeId: true, items: true } })
    await Promise.all(sales.map((sale) => notifyStore(sale.storeId, {
      title: 'Tem uma encomenda nova', message: `Guarde ${listItems(sale.items)}. Avisamos quando puder preparar.`,
      tab: 'encomendas', button: 'Ver encomenda',
    })))
  } catch (err) { logError(err, 'store:order-notice') }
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
    await Promise.all(sales.map(async (sale) => {
      const { count } = await prisma.storeSale.updateMany({ where: { id: sale.id, readyNoticeAt: null }, data: { readyNoticeAt: new Date() } })
      if (count === 0) return
      await notifyStore(sale.storeId, {
        title: 'Já pode preparar uma encomenda', message: `Prepare ${listItems(sale.items)} e avise-nos quando estiver pronto. Nós vamos buscar e entregamos ao cliente.`,
        tab: 'encomendas', button: 'Ver encomenda',
      })
    }))
  } catch (err) { logError(err, 'store:ready-notice') }
}
