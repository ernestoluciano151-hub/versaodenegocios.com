import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { afterOrderConfirmed } from '@/lib/orders/confirmed'
import { requireAdmin } from '@/lib/admin-auth'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin(req)
  if (error) return error

  const { id } = await params

  const payment = await prisma.payment.update({
    where: { id },
    data: { paymentStatus: 'paid', paymentDate: new Date() },
  })

  // Só avança: uma encomenda já enviada ou entregue não volta atrás por ser paga
  await prisma.order.updateMany({
    where: { id: payment.orderId, status: { in: ['awaiting_confirmation', 'cancelled', 'returned'] } },
    data: { status: 'confirmed' },
  })
  await afterOrderConfirmed(payment.orderId)

  return NextResponse.json(payment)
}
