import { NextRequest, NextResponse } from 'next/server'
import type { ProductReviewStatus } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const VIEWS: Record<string, ProductReviewStatus> = { pendentes: 'pending', aprovados: 'approved', recusados: 'rejected' }

/** Produtos das lojas parceiras. `?estado=pendentes|aprovados|recusados` */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const view = req.nextUrl.searchParams.get('estado') ?? ''
  const reviewStatus = Object.hasOwn(VIEWS, view) ? VIEWS[view] : 'pending'
  const [products, groups] = await Promise.all([
    prisma.product.findMany({
      where: { reviewStatus, deletedAt: null },
      select: {
        id: true, slug: true, name: true, kind: true, brand: true, description: true, condition: true, warranty: true, images: true, stock: true,
        price: true, salePrice: true, active: true, paused: true, reviewReason: true, updatedAt: true,
        category: { select: { name: true } }, digital: { select: { topic: true, level: true, accessDays: true, outcomes: true } }, store: { select: { name: true, status: true } },
      },
      orderBy: { updatedAt: reviewStatus === 'pending' ? 'asc' : 'desc' },
      take: 200,
    }),
    prisma.product.groupBy({ by: ['reviewStatus'], where: { reviewStatus: { not: null }, deletedAt: null }, _count: { _all: true } }),
  ])
  const count = (status: ProductReviewStatus) => groups.find((g) => g.reviewStatus === status)?._count._all ?? 0
  return NextResponse.json({ products, counts: { pendentes: count('pending'), aprovados: count('approved'), recusados: count('rejected') } })
}
