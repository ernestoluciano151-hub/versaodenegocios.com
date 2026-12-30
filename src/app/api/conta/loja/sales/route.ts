import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { requireStore } from '@/lib/stores'

export const dynamic = 'force-dynamic'

/** Vendas da loja. Sem dados do cliente: quem entrega é a VN Commerce. */
export async function GET(req: NextRequest) {
  const { error, store } = await requireStore(req, { open: false })
  if (error) return error
  const sales = await prisma.storeSale.findMany({
    where: { storeId: store.id },
    select: {
      id: true, orderId: true, gross: true, feeRate: true, fee: true, affiliateAmount: true, net: true, items: true,
      status: true, preparedAt: true, createdAt: true, order: { select: { status: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })
  return NextResponse.json(sales)
}
