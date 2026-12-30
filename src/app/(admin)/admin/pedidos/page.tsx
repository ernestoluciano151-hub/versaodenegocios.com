export const dynamic = 'force-dynamic'
import { Suspense } from 'react'
import Link from 'next/link'
import { TopBar } from '@/components/admin/TopBar'
import { prisma } from '@/lib/prisma'
import { formatCurrency, formatDate } from '@/lib/utils'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/OrderStatusBadge'
import { Button } from '@/components/ui/button'
import { Eye, Search, ChevronLeft, ChevronRight } from 'lucide-react'
import type { OrderStatus, PaymentStatus } from '@/types'

export const metadata = { title: 'Encomendas' }

const PAGE_SIZE = 25

async function getOrders(status?: string, search?: string, page = 1) {
  const where = {
    ...(status ? { status: status as OrderStatus } : {}),
    ...(search ? {
      OR: [
        { customer: { name: { contains: search, mode: 'insensitive' as const } } },
        { guestName: { contains: search, mode: 'insensitive' as const } },
        { guestEmail: { contains: search, mode: 'insensitive' as const } },
      ],
    } : {}),
  }
  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      include: {
        customer: { select: { name: true, email: true } },
        payments: { select: { paymentMethod: true, paymentStatus: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.order.count({ where }),
  ])
  return { orders, total, pages: Math.ceil(total / PAGE_SIZE) }
}

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'awaiting_confirmation', label: 'Aguardando' },
  { value: 'confirmed', label: 'Confirmados' },
  { value: 'processing', label: 'Em Processamento' },
  { value: 'shipped', label: 'Enviados' },
  { value: 'delivered', label: 'Entregues' },
  { value: 'cancelled', label: 'Cancelados' },
]

async function OrdersTable({ status, search, page }: { status?: string; search?: string; page: number }) {
  const { orders, total, pages } = await getOrders(status, search, page)

  const buildUrl = (p: number) => {
    const params = new URLSearchParams()
    if (status) params.set('status', status)
    if (search) params.set('q', search)
    params.set('page', String(p))
    return `/admin/pedidos?${params.toString()}`
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="border-b border-vn-border bg-vn-solid">
            <tr>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Pedido</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Cliente</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Estado</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Pagamento</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Total</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Data</th>
              <th className="py-3 px-4 sticky right-0 bg-vn-solid" />
            </tr>
          </thead>
          <tbody className="divide-y divide-vn-border">
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-vn-hover group">
                <td className="py-3 px-4 font-mono text-xs font-semibold text-vn-text">
                  #{order.id.slice(-8).toUpperCase()}
                </td>
                <td className="py-3 px-4">
                  <p className="font-medium text-vn-text">{order.customer?.name ?? order.guestName ?? 'Convidado'}</p>
                  <p className="text-xs text-vn-muted">{order.customer?.email ?? order.guestEmail}</p>
                </td>
                <td className="py-3 px-4">
                  <OrderStatusBadge status={order.status as OrderStatus} />
                </td>
                <td className="py-3 px-4">
                  {order.payments[0] && (
                    <PaymentStatusBadge status={order.payments[0].paymentStatus as PaymentStatus} />
                  )}
                </td>
                <td className="py-3 px-4 font-medium text-vn-text">{formatCurrency(Number(order.total))}</td>
                <td className="py-3 px-4 text-xs text-vn-muted">{formatDate(order.createdAt)}</td>
                <td className="py-3 px-4 sticky right-0 bg-vn-solid shadow-[-8px_0_8px_-8px_rgba(0,0,0,0.08)]">
                  <Link href={`/admin/pedidos/${order.id}`}>
                    <Button size="sm" variant="ghost" aria-label="Ver encomenda"><Eye className="w-4 h-4 shrink-0" strokeWidth={2.25} /></Button>
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {orders.length === 0 && (
          <div className="text-center py-12 text-vn-muted">Nenhum pedido encontrado.</div>
        )}
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div className="px-4 py-3 border-t border-vn-border flex items-center justify-between">
          <p className="text-xs text-vn-muted">{total} pedidos · página {page} de {pages}</p>
          <div className="flex gap-1">
            {page > 1 && (
              <Link href={buildUrl(page - 1)}>
                <Button size="sm" variant="ghost"><ChevronLeft className="w-4 h-4" /></Button>
              </Link>
            )}
            {Array.from({ length: Math.min(pages, 7) }, (_, i) => {
              const p = i + 1
              return (
                <Link key={p} href={buildUrl(p)}>
                  <Button size="sm" variant={p === page ? 'default' : 'ghost'} className={p === page ? 'bg-orange-500 text-vn-ink hover:bg-orange-400' : ''}>
                    {p}
                  </Button>
                </Link>
              )
            })}
            {page < pages && (
              <Link href={buildUrl(page + 1)}>
                <Button size="sm" variant="ghost"><ChevronRight className="w-4 h-4" /></Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default async function PedidosAdminPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string; page?: string }> }) {
  const { status, q, page: pageStr } = await searchParams
  const page = Math.max(1, parseInt(pageStr ?? '1', 10) || 1)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar title="Encomendas" />
      <div className="flex-1 overflow-y-auto p-6">
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3 p-4 border-b border-vn-border">
            <form className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-vn-muted" />
                <input
                  name="q"
                  defaultValue={q}
                  placeholder="Pesquisar cliente..."
                  className="pl-9 pr-4 py-2 text-sm border border-vn-border rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500 w-56"
                />
              </div>
              <div className="flex gap-1 flex-wrap">
                {statusOptions.map((opt) => (
                  <Link
                    key={opt.value}
                    href={`/admin/pedidos${opt.value ? `?status=${opt.value}` : ''}`}
                    className={`px-3 py-1.5 text-xs rounded-full font-medium transition-colors ${status === opt.value || (!status && !opt.value) ? 'bg-orange-500 text-vn-ink' : 'bg-vn-hover text-vn-muted hover:bg-vn-border'}`}
                  >
                    {opt.label}
                  </Link>
                ))}
              </div>
            </form>
          </div>

          <Suspense fallback={<div className="p-8 text-center text-vn-muted">A carregar...</div>}>
            <OrdersTable status={status} search={q} page={page} />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
