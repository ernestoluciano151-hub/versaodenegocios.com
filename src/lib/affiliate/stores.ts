import type { Prisma, Store } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { MAIN_STORE_ID } from '@/lib/stores/partner'
import type { CommissionRules } from './commission'

export { MAIN_STORE_ID }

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
    create: { id: MAIN_STORE_ID, slug: MAIN_STORE_ID, status: 'active', name: 'VN Commerce', description: 'Produtos electrónicos importados, com entrega em Luanda.' },
  })
}

/** Taxa da VN Commerce nesta loja (%). A loja principal não paga taxa a si própria. */
export const feeOf = (store: Pick<Store, 'id' | 'feeRate'>) => (store.id === MAIN_STORE_ID ? 0 : Number(store.feeRate))

/**
 * Preço de hoje e custo, em números. Nas lojas parceiras a taxa conta como
 * custo, para a comissão do afiliado sair só do que sobra ao lojista.
 */
export function pricesOf(p: { price: Prisma.Decimal; salePrice: Prisma.Decimal | null; purchasePrice: Prisma.Decimal | null }, feeRate = 0) {
  const sale = p.salePrice ? Number(p.salePrice) : 0
  const price = sale > 0 ? sale : Number(p.price)
  return { price, cost: p.purchasePrice ? Number(p.purchasePrice) + price * (feeRate / 100) : null }
}

/** Link pessoal do afiliado, no domínio actual da loja. */
export const affiliateLink = (code: string) => `${process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'}?ref=${encodeURIComponent(code)}`

/** Um afiliado bloqueado pela administração não vende em loja nenhuma. */
export const isBlocked = (status: string) => status === 'suspended' || status === 'inactive'
