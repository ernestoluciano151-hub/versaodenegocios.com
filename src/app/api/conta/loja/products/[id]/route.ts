import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { notify, refreshStoreProducts, requireStore } from '@/lib/stores'
import { contentChanged, productError, readProduct } from '@/lib/stores/products'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

/**
 * Altera um produto da loja, ou só `{ paused }`. Preço e stock valem logo; mudar
 * o que o cliente vê tira o produto da venda até nova revisão.
 */
export async function PATCH(req: NextRequest, { params }: Params) {
  const { error, store } = await requireStore(req)
  if (error) return error

  const { id } = await params
  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const before = await prisma.product.findFirst({ where: { id, storeId: store.id, kind: 'physical', deletedAt: null } })
  if (!before) return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 })

  if (typeof body?.paused === 'boolean') {
    const paused = body.paused
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: { paused } })
      await refreshStoreProducts(tx, store.id)
    })
    return NextResponse.json({ ok: true, review: false })
  }

  const product = readProduct(body)
  const problem = productError(product, process.env.CLOUDINARY_CLOUD_NAME)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (product.categoryId !== before.categoryId && !(await prisma.category.findFirst({ where: { id: product.categoryId, active: true, deletedAt: null }, select: { id: true } }))) {
    return NextResponse.json({ error: 'Escolha a categoria.' }, { status: 400 })
  }

  const review = contentChanged({ ...before, warranty: before.warranty ?? '' }, product)
  await prisma.$transaction(async (tx) => {
    await tx.product.update({
      where: { id },
      data: { ...product, warranty: product.warranty || null, ...(review ? { reviewStatus: 'pending' as const, reviewReason: null } : {}) },
    })
    await refreshStoreProducts(tx, store.id)
  })
  if (review) await notify(null, 'store', { title: 'Produto por rever', message: `${store.name} alterou ${product.name}.`, route: '/admin/lojas?aba=produtos' })
  return NextResponse.json({ ok: true, review })
}

/** Retira o produto da loja. Fica guardado por causa das encomendas antigas. */
export async function DELETE(req: NextRequest, { params }: Params) {
  const { error, store } = await requireStore(req)
  if (error) return error
  const { count } = await prisma.product.updateMany({
    where: { id: (await params).id, storeId: store.id, kind: 'physical', deletedAt: null },
    data: { deletedAt: new Date(), active: false, visibility: 'archived' },
  })
  if (count === 0) return NextResponse.json({ error: 'Produto não encontrado.' }, { status: 404 })
  return NextResponse.json({ ok: true })
}
