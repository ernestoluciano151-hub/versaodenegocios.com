import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { notify, requireStore } from '@/lib/stores'
import { productError, readProduct } from '@/lib/stores/products'
import { slugify } from '@/lib/utils'

export const dynamic = 'force-dynamic'

const MAX_PRODUCTS = 300

/** Todos os produtos da loja, incluindo os que estão em revisão ou fora da venda. */
export async function GET(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error
  const products = await prisma.product.findMany({
    where: { storeId: store.id, kind: 'physical', deletedAt: null },
    select: {
      id: true, slug: true, name: true, brand: true, description: true, categoryId: true, condition: true, warranty: true, images: true,
      price: true, salePrice: true, purchasePrice: true, stock: true, reviewStatus: true, reviewReason: true, paused: true,
      category: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(products.map((p) => ({
    ...p,
    warranty: p.warranty ?? '',
    price: Number(p.price),
    salePrice: p.salePrice === null ? null : Number(p.salePrice),
    purchasePrice: p.purchasePrice === null ? null : Number(p.purchasePrice),
  })))
}

/** Produto novo. Fica escondido até a VN Commerce o aprovar. */
export async function POST(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error

  const product = readProduct(await req.json().catch(() => null))
  const problem = productError(product, process.env.CLOUDINARY_CLOUD_NAME)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (!store.address) return NextResponse.json({ error: 'Escreva primeiro a morada de recolha, em Dados. É onde vamos buscar os produtos.' }, { status: 409 })
  const [category, count] = await Promise.all([
    prisma.category.findFirst({ where: { id: product.categoryId, active: true, deletedAt: null }, select: { id: true } }),
    prisma.product.count({ where: { storeId: store.id, kind: 'physical', deletedAt: null } }),
  ])
  if (!category) return NextResponse.json({ error: 'Escolha a categoria.' }, { status: 400 })
  if (count >= MAX_PRODUCTS) return NextResponse.json({ error: `Pode ter até ${MAX_PRODUCTS} produtos. Fale connosco se precisar de mais.` }, { status: 409 })

  const base = slugify(product.name).slice(0, 80) || 'produto'
  for (let attempt = 0; ; attempt++) {
    const code = Math.random().toString(36).slice(2, 8).padEnd(6, '0')
    try {
      const created = await prisma.product.create({
        data: {
          ...product, warranty: product.warranty || null, originCountry: '',
          slug: attempt === 0 ? base : `${base}-${code}`, sku: `LP-${code.toUpperCase()}`,
          storeId: store.id, reviewStatus: 'pending', active: false, visibility: 'hidden',
          inventory: { create: { quantity: product.stock, minStock: 1 } }, minStock: 1,
        },
        select: { id: true },
      })
      await notify(null, 'store', { title: 'Produto por rever', message: `${store.name} quer vender ${product.name}.`, route: '/admin/lojas?aba=produtos' })
      return NextResponse.json(created, { status: 201 })
    } catch (err) {
      // Endereço ou referência repetidos: tenta com outros
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002' || attempt >= 5) throw err
    }
  }
}
