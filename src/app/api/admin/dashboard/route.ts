import { NextRequest, NextResponse } from 'next/server'
import { MAIN_STORE_ID, productsOfStore } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'
import { requireAdmin } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error } = await requireAdmin(req)
  if (error) return error


  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)

  const [totalOrders, monthRevenue, totalCustomers, lowStock, topProducts] = await Promise.all([
    prisma.order.count({ where: { status: { not: 'cancelled' } } }),
    prisma.order.aggregate({
      _sum: { total: true },
      where: { createdAt: { gte: startOfMonth }, status: { not: 'cancelled' } },
    }),
    prisma.customer.count({ where: { active: true } }),
    prisma.product.count({ where: { AND: [productsOfStore(MAIN_STORE_ID)], kind: 'physical', active: true, stock: { lte: 5 } } }),
    prisma.orderItem.groupBy({
      by: ['productId'],
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 5,
    }),
  ])

  return NextResponse.json({
    totalOrders,
    monthRevenue: Number(monthRevenue._sum.total ?? 0),
    totalCustomers,
    lowStock,
    topProducts,
  })
}
