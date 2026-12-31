import { NextResponse, type NextRequest } from 'next/server'
import type { Prisma, Store } from '@prisma/client'
import { MAIN_STORE_ID, ON_SALE } from '@/lib/affiliate/stores'
import { requireCustomer, type CustomerSession } from '@/lib/customer-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

/** Parte de cada venda que fica para a VN Commerce, quando não se combina outra. */
export const DEFAULT_FEE = 10
export const MAX_FEE = 50

export const cents = (value: number) => Math.round(value * 100) / 100

export const PARTNER_STORE = { id: { not: MAIN_STORE_ID } } satisfies Prisma.StoreWhereInput

/** Lojas de outra pessoa. A principal não tem dono, e um simples "diferente de" deixava-a de fora. */
export const notOwnedBy = (customerId: string) => ({ OR: [{ ownerId: null }, { ownerId: { not: customerId } }] }) satisfies Prisma.StoreWhereInput

/** Lojas parceiras com alguma coisa à venda: só estas aparecem ao público. */
export const OPEN_PARTNER = { ...PARTNER_STORE, active: true, products: { some: ON_SALE } } satisfies Prisma.StoreWhereInput

type Access = { error: Response; store: null; customer: null } | { error: null; store: Store; customer: CustomerSession }

/**
 * Loja do cliente com sessão iniciada. Só devolve a loja de que é dono: o
 * identificador nunca vem do pedido. Por omissão exige a loja aberta.
 */
export async function requireStore(req: NextRequest, { open = true } = {}): Promise<Access> {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return { error: error ?? NextResponse.json({ error: 'Não autorizado' }, { status: 401 }), store: null, customer: null }
  const store = await prisma.store.findUnique({ where: { ownerId: customer.id } })
  if (!store) return { error: NextResponse.json({ error: 'Ainda não tem uma loja.' }, { status: 404 }), store: null, customer: null }
  if (open && store.status !== 'active') return { error: NextResponse.json({ error: 'A sua loja não está aberta.' }, { status: 403 }), store: null, customer: null }
  return { error: null, store, customer }
}

/**
 * Põe à venda só os produtos aprovados, não pausados e de lojas abertas, e tira
 * os outros. O resto do site só olha para "active" e "visibility", por isso tem
 * de ser chamada sempre que muda a loja, a revisão ou a pausa.
 */
export async function refreshStoreProducts(tx: Prisma.TransactionClient, storeId: string): Promise<void> {
  if (storeId === MAIN_STORE_ID) return
  const store = await tx.store.findUnique({ where: { id: storeId }, select: { active: true } })
  const onSale: Prisma.ProductWhereInput = { reviewStatus: 'approved', paused: false, deletedAt: null }
  // Só toca no que tem mesmo de mudar: a revisão usa "updatedAt" para saber se
  // o lojista alterou o produto depois de ter sido visto
  if (store?.active) await tx.product.updateMany({ where: { storeId, ...onSale, active: false }, data: { active: true, visibility: 'visible' } })
  await tx.product.updateMany({
    where: { storeId, active: true, ...(store?.active ? { NOT: onSale } : {}) },
    data: { active: false, visibility: 'hidden' },
  })
}

/** Os produtos das lojas parceiras só mudam pelo dono ou pela revisão em /admin/lojas, e os cursos no editor deles. */
export async function isPartnerProduct(id: string): Promise<boolean> {
  return (await prisma.product.count({ where: { id, OR: [{ kind: { not: 'physical' } }, { storeId: { not: null }, NOT: { storeId: MAIN_STORE_ID } }] } })) > 0
}
export const partnerProductError = () => NextResponse.json({ error: 'Este produto trata-se em Lojas parceiras ou em Cursos e infoprodutos.' }, { status: 409 })

interface Notice { title: string; message: string; route?: string }

/** Aviso no sino. `to: null` é para a administração. Uma falha aqui nunca estraga o resto. */
export async function notify(to: string | null, type: string, { title, message, route }: Notice): Promise<void> {
  try {
    await prisma.notification.create({ data: { customerId: to, type, title, message, ...(route ? { data: { route } } : {}) } })
  } catch (err) { logError(err, `notification:${type}`) }
}

/** Quem fez a alteração: alguém da administração (com `userId`) ou o dono da loja. */
export interface Actor { userId: string | null; name: string }

export async function audit(actor: Actor, action: string, entity: string, entityId: string, newData: Prisma.InputJsonObject, oldData?: Prisma.InputJsonObject): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: { userId: actor.userId, action, entity, entityId, oldData, newData: { ...newData, ...(actor.userId ? {} : { by: actor.name }) } },
    })
  } catch (err) { logError(err, `audit:${action}`) }
}
