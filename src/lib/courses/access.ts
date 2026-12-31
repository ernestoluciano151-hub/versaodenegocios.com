import type { NextRequest } from 'next/server'
import { Prisma } from '@prisma/client'
import { requireAdmin } from '@/lib/admin-auth'
import { getCustomerSession } from '@/lib/customer-auth'
import { sendAccessEmail } from '@/lib/email'
import { logError } from '@/lib/logger'
import { hasPermission, isSuperRole } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'
import { notify } from '@/lib/stores'
import { notifyStoresSold } from '@/lib/stores/notices'
import { accessLabel, isDigital } from './rules'

const DAY = 86_400_000

/** Acesso que vale hoje. */
export const validAccess = (now = new Date()) =>
  ({ revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }) satisfies Prisma.CourseAccessWhereInput

/** Encomenda que dá direito ao que tem dentro: paga e não anulada. */
const PAID_ORDER = { payments: { some: { paymentStatus: 'paid' } }, status: { notIn: ['cancelled', 'returned'] } } satisfies Prisma.OrderWhereInput

/** Abre o acesso. Devolve false se esta encomenda já o tinha aberto. */
async function grant(customerId: string, orderId: string, paidAt: Date, productId: string, days: number | null): Promise<boolean> {
  const now = new Date()
  const current = await prisma.courseAccess.findUnique({ where: { customerId_productId: { customerId, productId } } })
  // Quem renova antes do fim não perde os dias que faltavam
  const from = current && !current.revokedAt && current.expiresAt && current.expiresAt > now && current.orderId !== orderId ? current.expiresAt : now
  const data = { orderId, grantedAt: now, expiresAt: days === null ? null : new Date(from.getTime() + days * DAY), revokedAt: null, noticeAt: null }
  if (!current) {
    try {
      await prisma.courseAccess.create({ data: { customerId, productId, ...data } })
    } catch (err) {
      // Duas confirmações ao mesmo tempo: a outra já abriu o acesso
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002') throw err
      return false
    }
    return true
  }
  // Uma encomenda antiga que muda de estado não volta a contar por cima de uma renovação
  const { count } = await prisma.courseAccess.updateMany({
    where: { id: current.id, OR: [{ orderId: null }, { orderId: { not: orderId }, grantedAt: { lt: paidAt } }, { revokedAt: { not: null } }] },
    data,
  })
  return count > 0
}

/** Fecha o que esta encomenda abriu, a não ser que o cliente o tenha comprado também noutra. */
async function revoke(customerId: string, orderId: string): Promise<void> {
  const open = await prisma.courseAccess.findMany({ where: { customerId, orderId, revokedAt: null }, select: { id: true, productId: true } })
  for (const access of open) {
    const other = await prisma.order.findFirst({ where: { ...PAID_ORDER, id: { not: orderId }, customerId, items: { some: { productId: access.productId } } }, select: { id: true } })
    await prisma.courseAccess.updateMany({ where: { id: access.id, orderId }, data: other ? { orderId: other.id } : { revokedAt: new Date() } })
  }
}

/** Avisa uma vez, no sino e por email, de que o que comprou já se pode abrir. */
async function announce(customer: { id: string; name: string; email: string }, orderId: string): Promise<void> {
  const items = await prisma.courseAccess.findMany({
    where: { customerId: customer.id, orderId, revokedAt: null, noticeAt: null },
    select: { id: true, product: { select: { name: true, slug: true, kind: true, digital: { select: { accessDays: true } } } } },
  })
  if (items.length === 0) return
  const { count } = await prisma.courseAccess.updateMany({ where: { id: { in: items.map((i) => i.id) }, noticeAt: null }, data: { noticeAt: new Date() } })
  if (count !== items.length) return
  const names = items.map((i) => i.product.name).join(', ')
  await notify(customer.id, 'access', { title: 'Já pode começar', message: `${names} está na sua área de membros.`, route: items.length === 1 ? `/membros/${items[0].product.slug}` : '/membros' })
  await sendAccessEmail(customer.email, {
    name: customer.name,
    items: items.map(({ product }) => ({ name: product.name, slug: product.slug, course: product.kind === 'course', access: accessLabel(product.digital?.accessDays ?? null) })),
  })
}

/**
 * Acerta o acesso aos cursos e infoprodutos com o estado da encomenda: abre
 * quando está paga e fecha se for anulada ou devolvida. Uma encomenda só com
 * isto fica logo entregue. Chamar antes de syncEarningsWithOrder. Pode
 * repetir-se sem dar dias a mais nem enviar o aviso duas vezes.
 */
export async function syncAccess(orderId: string): Promise<void> {
  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        status: true, customer: { select: { id: true, name: true, email: true } }, payments: { where: { paymentStatus: 'paid' }, select: { paymentDate: true, createdAt: true } },
        items: { select: { product: { select: { id: true, kind: true, digital: { select: { accessDays: true } } } } } },
      },
    })
    const products = order?.items.map((i) => i.product) ?? []
    const digital = products.filter((p) => isDigital(p.kind))
    if (!order?.customer || digital.length === 0) return

    if (order.status === 'cancelled' || order.status === 'returned') return await revoke(order.customer.id, orderId)
    const [payment] = order.payments
    if (!payment) return

    let opened = false
    for (const product of digital) {
      if (await grant(order.customer.id, orderId, payment.paymentDate ?? payment.createdAt, product.id, product.digital?.accessDays ?? null)) opened = true
    }
    if (digital.length === products.length) {
      await prisma.order.updateMany({ where: { id: orderId, status: { not: 'delivered' } }, data: { status: 'delivered' } })
    }
    if (opened) await notifyStoresSold(orderId)
    await announce(order.customer, orderId)
  } catch (err) { logError(err, 'courses:access') }
}

/** O cliente já tem isto aberto e sem prazo a acabar? Então não precisa de comprar outra vez. */
export async function alreadyOwned(customerId: string, productIds: string[]): Promise<string[]> {
  const rows = await prisma.courseAccess.findMany({ where: { customerId, productId: { in: productIds }, revokedAt: null, expiresAt: null }, select: { productId: true } })
  return rows.map((r) => r.productId)
}

export type Viewer = { customerId: string | null; staff: boolean }

/** Quem está a pedir. Em páginas chamar sem argumentos; em rotas passar `req`. */
export async function getViewer(req?: NextRequest): Promise<Viewer> {
  const customer = await getCustomerSession(req)
  if (customer) return { customerId: customer.id, staff: false }
  const { session } = await requireAdmin(req)
  const staff = !!session && (isSuperRole(session.user.role) || hasPermission(session.user.permissions, 'canEditProducts') || hasPermission(session.user.permissions, 'canViewFinancial'))
  return { customerId: null, staff }
}

/**
 * `aluno` comprou; `autor` é o dono da loja ou alguém da equipa, que podem ver
 * o conteúdo para o rever. Null: não pode abrir.
 */
export async function roleFor(viewer: Viewer, productId: string): Promise<'aluno' | 'autor' | null> {
  if (viewer.staff) return 'autor'
  if (!viewer.customerId) return null
  const access = await prisma.courseAccess.count({ where: { customerId: viewer.customerId, productId, ...validAccess() } })
  if (access > 0) return 'aluno'
  const owner = await prisma.product.count({ where: { id: productId, store: { ownerId: viewer.customerId } } })
  return owner > 0 ? 'autor' : null
}
