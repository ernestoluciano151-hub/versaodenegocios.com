import type { Prisma, Store } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import type { CommissionRules } from './commission'

/** Loja principal. Os produtos sem `storeId` são dela. */
export const MAIN_STORE_ID = 'vn-commerce'

export const storeOf = (product: { storeId: string | null }) => product.storeId ?? MAIN_STORE_ID

export const productsOfStore = (storeId: string): Prisma.ProductWhereInput =>
  storeId === MAIN_STORE_ID ? { OR: [{ storeId: null }, { storeId }] } : { storeId }

/** Produtos que se podem comprar hoje na loja. */
export const ON_SALE: Prisma.ProductWhereInput = { active: true, visibility: 'visible', deletedAt: null }

export function rulesOf(store: Pick<Store, 'minCommission' | 'maxCommission' | 'maxMarginShare' | 'maxWithoutCost'>): CommissionRules {
  return {
    minCommission: Number(store.minCommission),
    maxCommission: Number(store.maxCommission),
    maxMarginShare: Number(store.maxMarginShare),
    maxWithoutCost: Number(store.maxWithoutCost),
  }
}

export function getMainStore(): Promise<Store> {
  return prisma.store.upsert({
    where: { id: MAIN_STORE_ID },
    update: {},
    create: { id: MAIN_STORE_ID, slug: MAIN_STORE_ID, name: 'VN Commerce', description: 'Produtos electrónicos importados, com entrega em Luanda.' },
  })
}

/** Preço de hoje e preço de custo, em números. */
export function pricesOf(p: { price: Prisma.Decimal; salePrice: Prisma.Decimal | null; purchasePrice: Prisma.Decimal | null }) {
  const sale = p.salePrice ? Number(p.salePrice) : 0
  return {
    price: sale > 0 ? sale : Number(p.price),
    cost: p.purchasePrice ? Number(p.purchasePrice) : null,
  }
}

/** Um afiliado bloqueado pela administração não vende em loja nenhuma. */
export const isBlocked = (status: string) => status === 'suspended' || status === 'inactive'
