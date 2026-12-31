import { NextRequest, NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { PRIVATE_PRODUCT_FIELDS } from '@/lib/publicProduct'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const search = searchParams.get('search')
  const categoria = searchParams.get('categoria')
  const limit = Number(searchParams.get('limit') ?? 20)
  const page = Number(searchParams.get('page') ?? 1)
  const skip = (page - 1) * limit

  const where: Record<string, unknown> = { kind: 'physical', active: true, visibility: 'visible', deletedAt: null }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { brand: { contains: search, mode: 'insensitive' } },
      { sku: { contains: search, mode: 'insensitive' } },
    ]
  }
  if (categoria) where.category = { slug: categoria }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w = where as any
  const [products, total] = await Promise.all([
    prisma.product.findMany({ where: w, omit: PRIVATE_PRODUCT_FIELDS, include: { category: { select: { name: true, slug: true } } }, orderBy: { createdAt: 'desc' }, skip, take: limit }),
    prisma.product.count({ where: w }),
  ])

  // Cache public listings for 30s at the edge — search queries are not cached (vary by params)
  const cacheHeader = search || categoria
    ? 'no-store'
    : 'public, s-maxage=30, stale-while-revalidate=120'

  return NextResponse.json({ products, total, page, totalPages: Math.ceil(total / limit) }, {
    headers: { 'Cache-Control': cacheHeader },
  })
}

export async function POST(req: NextRequest) {
  const { error: authError } = await requireAdmin(req)
  if (authError) return authError
  const body = await req.json()
  const { name, brand, categoryId, description, price, sku, stock, images, technicalSpecs, originCountry, ...rest } = body
  // A comissão tem regras próprias: só muda em /api/admin/commissions
  delete rest.commissionRate
  delete rest.storeId
  delete rest.reviewStatus
  delete rest.reviewReason
  delete rest.paused

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

  const product = await prisma.product.create({
    data: {
      name,
      slug,
      brand,
      categoryId,
      description,
      price,
      sku,
      stock: stock ?? 0,
      images: images ?? [],
      technicalSpecs: technicalSpecs ?? {},
      originCountry: originCountry ?? 'Angola',
      ...rest,
    },
  })

  if (product) {
    await prisma.inventory.create({
      data: { productId: product.id, quantity: product.stock, minStock: product.minStock },
    })
  }

  return NextResponse.json(product, { status: 201 })
}
