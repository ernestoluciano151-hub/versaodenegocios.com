import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { notify, requireStore } from '@/lib/stores'

export const dynamic = 'force-dynamic'

/** O lojista diz que os produtos estão prontos para a VN Commerce ir buscar. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, store } = await requireStore(req)
  if (error) return error

  const { id } = await params
  const { count } = await prisma.storeSale.updateMany({
    where: { id, storeId: store.id, status: 'pending', preparedAt: null, order: { status: { in: ['confirmed', 'processing'] } } },
    data: { preparedAt: new Date() },
  })
  if (count === 0) return NextResponse.json({ error: 'Esta encomenda já não está à espera de ser preparada.' }, { status: 409 })

  const { orderId } = await prisma.storeSale.findUniqueOrThrow({ where: { id }, select: { orderId: true } })
  await notify(null, 'store', {
    title: 'Produtos prontos para recolher', route: `/admin/pedidos/${orderId}`,
    message: `${store.name} já preparou a encomenda #${orderId.slice(-8).toUpperCase()}.`,
  })
  return NextResponse.json({ ok: true })
}
