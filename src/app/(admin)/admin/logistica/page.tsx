export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { TopBar } from '@/components/admin/TopBar'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge'
import { type OrderStatus } from '@/types'
import { Truck, Package, CheckCircle2, Clock } from 'lucide-react'

export const metadata = { title: 'Entregas' }

async function getLogisticsData() {
  const [toShip, inTransit, deliveredToday] = await Promise.all([
    // Confirmed/processing orders — ready to ship
    prisma.order.findMany({
      where: { status: { in: ['confirmed', 'processing'] } },
      include: {
        customer: { select: { name: true, email: true, phone: true } },
        items: { select: { quantity: true, product: { select: { name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    }),
    // Shipped but not yet delivered
    prisma.order.findMany({
      where: { status: 'shipped' },
      include: {
        customer: { select: { name: true, email: true, phone: true } },
        items: { select: { quantity: true, product: { select: { name: true } } } },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    // Delivered today
    prisma.order.count({
      where: {
        status: 'delivered',
        updatedAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
      },
    }),
  ])
  return { toShip, inTransit, deliveredToday }
}

export default async function LogisticaPage() {
  const { toShip, inTransit, deliveredToday } = await getLogisticsData()

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar title="Entregas" />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">

        {/* Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-orange-500/10 rounded-xl border border-orange-500/40 p-4">
            <Package className="w-5 h-5 text-vn-accent mb-1" />
            <p className="text-2xl font-bold text-vn-accent">{toShip.length}</p>
            <p className="text-xs text-vn-accent">Para Despachar</p>
          </div>
          <div className="bg-blue-500/10 rounded-xl border border-blue-500/30 p-4">
            <Truck className="w-5 h-5 text-blue-700 dark:text-blue-300 mb-1" />
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{inTransit.length}</p>
            <p className="text-xs text-blue-700 dark:text-blue-300">Em Trânsito</p>
          </div>
          <div className="bg-green-500/10 rounded-xl border border-green-500/30 p-4">
            <CheckCircle2 className="w-5 h-5 text-green-700 dark:text-green-300 mb-1" />
            <p className="text-2xl font-bold text-green-700 dark:text-green-300">{deliveredToday}</p>
            <p className="text-xs text-green-700 dark:text-green-300">Entregues Hoje</p>
          </div>
          <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
            <Clock className="w-5 h-5 text-vn-muted mb-1" />
            <p className="text-2xl font-bold text-vn-text">{toShip.length + inTransit.length}</p>
            <p className="text-xs text-vn-muted">Pedidos Activos</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* To ship */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-4 py-3 border-b border-vn-border flex items-center gap-2">
              <Package className="w-4 h-4 text-vn-accent" />
              <h3 className="font-semibold text-vn-text text-sm">Para Despachar</h3>
              <Badge variant="warning" className="ml-auto">{toShip.length}</Badge>
            </div>
            <ul className="divide-y divide-vn-border">
              {toShip.map((order) => {
                const addr = order.shippingAddress as { name?: string; city?: string; street?: string } | null
                const clientName = order.customer?.name ?? addr?.name ?? order.guestName ?? '-'
                const city = addr?.city ?? '-'
                return (
                  <li key={order.id} className="px-4 py-3 hover:bg-vn-hover">
                    <div className="flex items-center justify-between mb-0.5">
                      <Link href={`/admin/pedidos/${order.id}`} className="font-medium text-vn-text hover:text-vn-accent text-sm">
                        #{order.id.slice(-8).toUpperCase()}
                      </Link>
                      <OrderStatusBadge status={order.status as OrderStatus} />
                    </div>
                    <p className="text-xs text-vn-muted">{clientName} · {city}</p>
                    <p className="text-xs text-vn-muted">{order.items.map(i => `${i.product.name} ×${i.quantity}`).join(', ')}</p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-vn-muted">{formatDate(order.createdAt)}</span>
                      <span className="text-xs font-semibold text-vn-text">{formatCurrency(Number(order.total))}</span>
                    </div>
                  </li>
                )
              })}
              {toShip.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-vn-muted">Nenhum pedido para despachar</li>
              )}
            </ul>
          </div>

          {/* In transit */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-4 py-3 border-b border-vn-border flex items-center gap-2">
              <Truck className="w-4 h-4 text-blue-700 dark:text-blue-300" />
              <h3 className="font-semibold text-vn-text text-sm">Em Trânsito</h3>
              <Badge variant="secondary" className="ml-auto">{inTransit.length}</Badge>
            </div>
            <ul className="divide-y divide-vn-border">
              {inTransit.map((order) => {
                const addr = order.shippingAddress as { name?: string; city?: string } | null
                const clientName = order.customer?.name ?? addr?.name ?? order.guestName ?? '-'
                const city = addr?.city ?? '-'
                const tracking = (order as { trackingNumber?: string | null }).trackingNumber
                return (
                  <li key={order.id} className="px-4 py-3 hover:bg-vn-hover">
                    <div className="flex items-center justify-between mb-0.5">
                      <Link href={`/admin/pedidos/${order.id}`} className="font-medium text-vn-text hover:text-vn-accent text-sm">
                        #{order.id.slice(-8).toUpperCase()}
                      </Link>
                      <OrderStatusBadge status={order.status as OrderStatus} />
                    </div>
                    <p className="text-xs text-vn-muted">{clientName} · {city}</p>
                    {tracking && (
                      <p className="text-xs font-mono text-vn-accent mt-0.5">📦 {tracking}</p>
                    )}
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-vn-muted">Enviado {formatDate(order.updatedAt)}</span>
                      <span className="text-xs font-semibold text-vn-text">{formatCurrency(Number(order.total))}</span>
                    </div>
                  </li>
                )
              })}
              {inTransit.length === 0 && (
                <li className="px-4 py-8 text-center text-sm text-vn-muted">Nenhum pedido em trânsito</li>
              )}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
