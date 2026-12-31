export const dynamic = 'force-dynamic'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { TopBar } from '@/components/admin/TopBar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { isDigital, SECTION } from '@/lib/courses/rules'
import { formatCurrency, formatDate } from '@/lib/utils'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/OrderStatusBadge'
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS, type OrderStatus, type PaymentStatus, type PaymentMethodType } from '@/types'
import { ArrowLeft } from 'lucide-react'
import { OrderStatusSelect } from './OrderStatusSelect'

export const metadata = { title: 'Encomenda' }

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      items: { include: { product: { select: { name: true, slug: true, kind: true, images: true } } } },
      payments: true,
      storeSales: { include: { store: { select: { name: true, phone: true, address: true } } } },
    },
  })

  if (!order) notFound()

  const digital = order.items.filter((i) => isDigital(i.product.kind))
  const onlyDigital = digital.length === order.items.length
  const paid = order.payments.some((p) => p.paymentStatus === 'paid')
  const closed = order.status === 'cancelled' || order.status === 'returned'
  const physical = (items: unknown) => (items as { name: string; quantity: number; digital?: boolean }[]).filter((i) => !i.digital)
  const pickups = order.storeSales.filter((s) => physical(s.items).length > 0)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar
        title={`Encomenda #${order.id.slice(-8).toUpperCase()}`}
        actions={
          <Link href="/admin/pedidos">
            <Button variant="ghost" size="sm"><ArrowLeft className="w-4 h-4 mr-1" /> Voltar</Button>
          </Link>
        }
      />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {digital.length > 0 && !closed && (
          <p className="rounded-2xl border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-sm text-vn-text">
            {paid ? 'O pagamento está confirmado e o cliente já tem o acesso aos cursos e infoprodutos.' : <>Tem cursos ou infoprodutos. O acesso abre sozinho quando confirmar o pagamento em <Link href="/admin/pagamentos" className="font-semibold text-vn-accent hover:underline">Pagamentos</Link>.</>}
          </p>
        )}
        <div className="grid lg:grid-cols-3 gap-6">
          {/* Order items */}
          <div className="lg:col-span-2 space-y-4">
            <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
              <div className="px-5 py-4 border-b border-vn-border flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="font-semibold text-vn-text">Produtos</h2>
                <OrderStatusSelect orderId={order.id} currentStatus={order.status as OrderStatus} currentTrackingNumber={(order as { trackingNumber?: string | null }).trackingNumber} />
              </div>
              <div className="divide-y divide-vn-border">
                {order.items.map((item) => (
                  <div key={item.id} className="px-5 py-4 flex items-center gap-4">
                    <div className="w-12 h-12 bg-vn-hover rounded-lg overflow-hidden flex-shrink-0 border border-vn-border">
                      {item.product.images[0] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-contain p-1" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <Link href={`/admin/produtos`} className="font-medium text-vn-text hover:text-vn-accent text-sm truncate block">
                        {item.product.name}
                      </Link>
                      <p className="text-xs text-vn-muted">{isDigital(item.product.kind) ? SECTION[item.product.kind].item : `Qtd: ${item.quantity}`}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-vn-text text-sm">
                        {formatCurrency(Number(item.salePrice ?? item.price) * item.quantity)}
                      </p>
                      <p className="text-xs text-vn-muted">{formatCurrency(Number(item.salePrice ?? item.price))} × {item.quantity}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-5 py-4 bg-vn-hover border-t border-vn-border space-y-1">
                <div className="flex justify-between text-sm text-vn-muted">
                  <span>Subtotal</span>
                  <span>{formatCurrency(Number(order.subtotal))}</span>
                </div>
                {Number(order.discount) > 0 && (
                  <div className="flex justify-between text-sm text-green-700 dark:text-green-300">
                    <span>Desconto {order.couponCode && `(${order.couponCode})`}</span>
                    <span>-{formatCurrency(Number(order.discount))}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-semibold text-vn-text pt-1 border-t border-vn-border">
                  <span>Total</span>
                  <span>{formatCurrency(Number(order.total))}</span>
                </div>
              </div>
            </div>

            {pickups.length > 0 && (
              <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
                <h2 className="px-5 py-4 border-b border-vn-border font-semibold text-vn-text">Recolher nas lojas parceiras</h2>
                <ul className="divide-y divide-vn-border">
                  {pickups.map((sale) => (
                    <li key={sale.id} className="px-5 py-4 flex flex-wrap items-start justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium text-vn-text">{sale.store.name}</p>
                        <p className="text-vn-muted">{physical(sale.items).map((i) => `${i.quantity} x ${i.name}`).join(', ')}</p>
                        <p className="text-vn-muted">{[sale.store.address, sale.store.phone].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="text-right ml-auto">
                        <p className={sale.preparedAt ? 'font-medium text-green-700 dark:text-green-300' : 'text-vn-muted'}>
                          {sale.status === 'cancelled' ? 'Anulada' : sale.status === 'approved' ? 'Entregue' : sale.preparedAt ? 'Pronto a recolher' : 'Ainda por preparar'}
                        </p>
                        <p className="text-vn-muted">A loja recebe {formatCurrency(Number(sale.net))}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Payments */}
            <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
              <div className="px-5 py-4 border-b border-vn-border">
                <h2 className="font-semibold text-vn-text">Pagamentos</h2>
              </div>
              <div className="divide-y divide-vn-border">
                {order.payments.map((p) => (
                  <div key={p.id} className="px-5 py-4 flex items-center justify-between">
                    <div>
                      <Badge variant="secondary" className="text-xs mb-1">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod as PaymentMethodType]}
                      </Badge>
                      <p className="text-xs text-vn-muted">{p.transactionReference ?? '-'}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{formatCurrency(Number(p.amount))}</p>
                      <PaymentStatusBadge status={p.paymentStatus as PaymentStatus} />
                    </div>
                  </div>
                ))}
                {order.payments.length === 0 && (
                  <p className="px-5 py-4 text-sm text-vn-muted">Sem pagamentos</p>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Status */}
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
              <h3 className="text-sm font-semibold text-vn-text mb-3">Estado</h3>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-vn-muted">Estado</span>
                  <OrderStatusBadge status={order.status as OrderStatus} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-vn-muted">Criado</span>
                  <span className="text-sm text-vn-text">{formatDate(order.createdAt)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-vn-muted">Actualizado</span>
                  <span className="text-sm text-vn-text">{formatDate(order.updatedAt)}</span>
                </div>
              </div>
            </div>

            {/* Customer */}
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
              <h3 className="text-sm font-semibold text-vn-text mb-3">Cliente</h3>
              {order.customer ? (
                <div className="space-y-1">
                  <p className="font-medium text-vn-text">{order.customer.name}</p>
                  <p className="text-sm text-vn-muted">{order.customer.email}</p>
                  <p className="text-sm text-vn-muted">{order.customer.phone}</p>
                  <Link href={`/admin/clientes/${order.customer.id}`} className="text-xs text-vn-accent hover:underline">Ver perfil →</Link>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-medium text-vn-text">{order.guestName ?? 'Convidado'}</p>
                  <p className="text-sm text-vn-muted">{order.guestEmail}</p>
                  <p className="text-sm text-vn-muted">{order.guestPhone}</p>
                </div>
              )}
            </div>

            {/* Delivery */}
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
              <h3 className="text-sm font-semibold text-vn-text mb-3">{onlyDigital ? 'Contacto' : 'Entrega'}</h3>
              {(() => {
                const addr = order.shippingAddress as { name?: string; email?: string; phone?: string; street?: string; city?: string; province?: string; country?: string } | null
                return addr ? (
                  <div className="space-y-1 text-sm text-vn-muted">
                    {addr.name && <p className="font-medium text-vn-text">{addr.name}</p>}
                    {addr.street && <p>{addr.street}</p>}
                    {(addr.city || addr.province) && <p>{[addr.city, addr.province].filter(Boolean).join(', ')}</p>}
                    {addr.country && <p className="text-vn-muted">{addr.country}</p>}
                    {addr.phone && <p className="text-vn-muted text-xs mt-1">{addr.phone}</p>}
                    {addr.email && <p className="text-vn-muted text-xs">{addr.email}</p>}
                  </div>
                ) : <p className="text-sm text-vn-muted">-</p>
              })()}
              {(order as { trackingNumber?: string | null }).trackingNumber && (
                <div className="mt-2 pt-2 border-t border-vn-border">
                  <p className="text-xs text-vn-muted mb-1">Número de Rastreio</p>
                  <p className="text-sm font-mono text-vn-accent">{(order as { trackingNumber?: string | null }).trackingNumber}</p>
                </div>
              )}
              {order.notes && (
                <div className="mt-2 pt-2 border-t border-vn-border">
                  <p className="text-xs text-vn-muted mb-1">Notas</p>
                  <p className="text-sm text-vn-muted">{order.notes}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
