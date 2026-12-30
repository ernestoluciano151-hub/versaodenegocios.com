import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { audit, refreshStoreProducts } from '@/lib/stores'
import { notifyStore } from '@/lib/stores/notices'

export const dynamic = 'force-dynamic'

/** `aprovar` põe o produto à venda; `recusar` devolve-o ao lojista, mesmo que já estivesse à venda. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  const actor = { userId: session.user.id, name: session.user.name || session.user.email || '' }

  const { id } = await params
  const body = await req.json().catch(() => null) as { action?: unknown; reason?: unknown; updatedAt?: unknown } | null
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 300) : ''
  const seen = typeof body?.updatedAt === 'string' ? new Date(body.updatedAt) : null
  if (body?.action !== 'aprovar' && body?.action !== 'recusar') return NextResponse.json({ error: 'Escolha aprovar ou recusar.' }, { status: 400 })
  if (!seen || Number.isNaN(seen.getTime())) return NextResponse.json({ error: 'Actualize a lista e tente de novo.' }, { status: 400 })
  if (body.action === 'recusar' && !reason) return NextResponse.json({ error: 'Escreva o motivo, para o lojista saber o que corrigir.' }, { status: 400 })

  const approve = body.action === 'aprovar'
  const product = await prisma.$transaction(async (tx) => {
    // "updatedAt": só vale para a versão que foi vista. Se o lojista mudou o
    // produto entretanto, é preciso olhar outra vez
    const { count } = await tx.product.updateMany({
      where: { id, updatedAt: seen, deletedAt: null, reviewStatus: { in: approve ? ['pending', 'rejected'] : ['pending', 'approved'] } },
      data: { reviewStatus: approve ? 'approved' : 'rejected', reviewReason: approve ? null : reason },
    })
    if (count === 0) return null
    const row = await tx.product.findUniqueOrThrow({ where: { id }, select: { name: true, storeId: true } })
    if (row.storeId) await refreshStoreProducts(tx, row.storeId)
    return row
  })
  if (!product?.storeId) return NextResponse.json({ error: 'O produto mudou entretanto. Actualize a lista e veja outra vez.' }, { status: 409 })

  await audit(actor, approve ? 'STORE_PRODUCT_APPROVED' : 'STORE_PRODUCT_REJECTED', 'Product', id, { reason })
  await notifyStore(product.storeId, {
    title: approve ? 'Produto aprovado' : 'Um produto precisa de correcção', tab: 'produtos', button: 'Ver produtos',
    message: approve ? `${product.name} já está à venda.` : `${product.name}. Motivo: ${reason}`,
  })
  return NextResponse.json({ ok: true })
}
