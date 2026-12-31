import type { CommissionStatus, Prisma } from '@prisma/client'
import { MAIN_STORE_ID, storeOf } from '@/lib/affiliate/stores'
import { cents } from '.'

export interface SaleLine {
  productId: string
  name: string
  storeId: string | null
  quantity: number
  unitPrice: number
  /** Curso ou infoproduto: não há nada para preparar */
  digital: boolean
}

/** Linha guardada na venda, para o lojista ver o que tem de preparar. */
export interface SaleItem { productId: string; name: string; quantity: number; price: number; digital?: boolean }

/**
 * Regista o que cada loja parceira tem a receber de uma encomenda, com a taxa
 * do momento da compra. Corre dentro da transacção da encomenda: ou ficam as
 * duas gravadas, ou nenhuma. Os cupões não descontam nestes produtos.
 */
export async function createStoreSales(tx: Prisma.TransactionClient, orderId: string, lines: SaleLine[]): Promise<void> {
  const partner = lines.filter((l) => storeOf(l) !== MAIN_STORE_ID)
  if (partner.length === 0) return
  const stores = await tx.store.findMany({ where: { id: { in: partner.map((l) => storeOf(l)) } }, select: { id: true, feeRate: true } })
  for (const store of stores) {
    const items: SaleItem[] = partner.filter((l) => l.storeId === store.id)
      .map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity, price: l.unitPrice, ...(l.digital ? { digital: true } : {}) }))
    const gross = cents(items.reduce((sum, i) => sum + i.price * i.quantity, 0))
    const fee = cents(gross * (Number(store.feeRate) / 100))
    await tx.storeSale.create({
      data: { storeId: store.id, orderId, gross, feeRate: store.feeRate, fee, net: cents(gross - fee), items: items as unknown as Prisma.InputJsonValue },
    })
  }
}

/**
 * Acerta as vendas das lojas com o estado da encomenda. O valor entra no saldo
 * quando é entregue e sai se for cancelada ou devolvida. Só mexe no saldo quem
 * consegue mudar o estado, por isso pode repetir-se sem contar duas vezes.
 */
export async function syncStoreSales(tx: Prisma.TransactionClient, orderId: string, status: CommissionStatus): Promise<void> {
  const sales = await tx.storeSale.findMany({ where: { orderId, status: { not: status } } })
  for (const sale of sales) {
    const { count } = await tx.storeSale.updateMany({ where: { id: sale.id, status: sale.status }, data: { status } })
    const counted = sale.status === 'approved'
    const counts = status === 'approved'
    if (count === 0 || counted === counts) continue
    const change = counts ? { increment: sale.net } : { decrement: sale.net }
    await tx.store.update({ where: { id: sale.storeId }, data: { balance: change, totalEarned: change } })
  }
}
