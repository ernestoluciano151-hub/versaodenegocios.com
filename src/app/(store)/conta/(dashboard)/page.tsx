export const dynamic = 'force-dynamic'
import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { getCustomerSession } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'
import { formatCurrency, formatDate } from '@/lib/utils'
import { OrderStatusBadge } from '@/components/admin/OrderStatusBadge'
import { type OrderStatus } from '@/types'
import {
  ShoppingBag, Heart, MapPin, Package, Bell, ChevronRight,
  Star, ArrowUpRight, Clock, CheckCircle2, Truck,
} from 'lucide-react'

export default async function ContaDashboardPage() {
  const session = await getCustomerSession()
  if (!session) redirect('/conta/login')

  const customer = await prisma.customer.findUnique({
    where: { id: session.id },
    include: {
      orders: {
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { payments: { select: { paymentMethod: true, paymentStatus: true } } },
      },
      wishlists: {
        take: 4,
        include: { product: { select: { id: true, name: true, images: true, price: true, salePrice: true, slug: true, stock: true } } },
        orderBy: { createdAt: 'desc' },
      },
      addresses: { where: { isDefault: true }, take: 1 },
      loyaltyAccount: { select: { points: true } },
      _count: { select: { orders: true, wishlists: true, notifications: true, addresses: true } },
    },
  })

  if (!customer) redirect('/conta/login')

  const [unreadCount, customOrdersCount] = await Promise.all([
    prisma.notification.count({ where: { customerId: session.id, read: false } }),
    prisma.customOrder.count({ where: { customerId: session.id, deletedAt: null, status: { notIn: ['delivered', 'cancelled', 'rejected'] } } }).catch(() => 0),
  ])

  const inProgress = customer.orders.filter(o => !['delivered', 'cancelled', 'returned'].includes(o.status))

  function statusIcon(status: string) {
    if (status === 'delivered') return <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300" />
    if (status === 'shipped') return <Truck className="w-4 h-4 text-blue-700 dark:text-blue-300" />
    return <Clock className="w-4 h-4 text-orange-400" />
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold tracking-tight text-vn-text">Olá, {customer.name.split(' ')[0]}</h1>
        <p className="text-vn-muted mt-1">
          {inProgress.length === 0
            ? 'Não tem encomendas em curso.'
            : inProgress.length === 1
              ? 'Tem 1 encomenda em curso.'
              : `Tem ${inProgress.length} encomendas em curso.`}
        </p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Encomendas', value: customer._count.orders, icon: ShoppingBag, href: '/conta/pedidos', accent: false },
          { label: 'Favoritos', value: customer._count.wishlists, icon: Heart, href: '/conta/favoritos', accent: false },
          { label: 'Pontos', value: (customer.loyaltyAccount?.points ?? 0).toLocaleString('pt-AO'), icon: Star, href: '/conta/fidelizacao', accent: false },
          { label: 'Notificações por ler', value: unreadCount, icon: Bell, href: '/conta/notificacoes', accent: unreadCount > 0 },
        ].map(({ label, value, icon: Icon, href, accent }) => (
          <Link
            key={label}
            href={href}
            className={`group relative bg-vn-solid rounded-3xl border p-4 hover:shadow-sm transition-all ${accent ? 'border-orange-500/40 bg-orange-500/10' : 'border-vn-border hover:border-vn-muted/50'}`}
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${accent ? 'bg-orange-500' : 'bg-vn-hover'}`}>
                <Icon className={`w-4 h-4 ${accent ? 'text-vn-ink' : 'text-vn-muted'}`} />
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-vn-muted/40 group-hover:text-vn-muted transition-colors" />
            </div>
            <p className={`text-xl font-bold ${accent ? 'text-vn-accent' : 'text-vn-text'}`}>{value}</p>
            <p className="text-xs text-vn-muted mt-0.5">{label}</p>
          </Link>
        ))}
      </div>

      {customOrdersCount > 0 && (
        <Link href="/conta/encomendas-personalizadas" className="vn-btn-soft">
          <Package className="w-4 h-4" aria-hidden />
          {customOrdersCount === 1 ? '1 pedido especial em curso' : `${customOrdersCount} pedidos especiais em curso`}
        </Link>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Recent orders */}
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          <div className="px-5 py-4 border-b border-vn-border flex items-center justify-between">
            <h2 className="font-semibold text-vn-text flex items-center gap-2 text-sm">
              <ShoppingBag className="w-4 h-4 text-vn-accent" /> Últimas encomendas
            </h2>
            <Link href="/conta/pedidos" className="text-xs text-vn-accent hover:underline flex items-center gap-0.5">
              Ver todas <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {customer.orders.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <ShoppingBag className="w-10 h-10 text-vn-muted/40 mx-auto mb-2" />
              <p className="text-sm text-vn-muted">Ainda não fez nenhuma encomenda.</p>
              <Link href="/produtos" className="text-vn-accent text-sm hover:underline mt-1.5 inline-block">
                Ver produtos
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-vn-border">
              {customer.orders.map((o) => (
                <li key={o.id}>
                  <Link href={`/conta/pedidos/${o.id}`} className="flex items-center justify-between px-5 py-3.5 hover:bg-vn-hover transition-colors">
                    <div className="flex items-center gap-2.5">
                      {statusIcon(o.status)}
                      <div>
                        <p className="text-sm font-medium text-vn-text">#{o.id.slice(-8).toUpperCase()}</p>
                        <p className="text-xs text-vn-muted">{formatDate(o.createdAt)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-sm text-vn-text">{formatCurrency(Number(o.total))}</p>
                      <OrderStatusBadge status={o.status as OrderStatus} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Wishlist preview */}
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          <div className="px-5 py-4 border-b border-vn-border flex items-center justify-between">
            <h2 className="font-semibold text-vn-text flex items-center gap-2 text-sm">
              <Heart className="w-4 h-4 text-vn-accent" /> Favoritos
            </h2>
            <Link href="/conta/favoritos" className="text-xs text-vn-accent hover:underline flex items-center gap-0.5">
              Ver todos <ChevronRight className="w-3 h-3" />
            </Link>
          </div>
          {customer.wishlists.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <Heart className="w-10 h-10 text-vn-muted/40 mx-auto mb-2" />
              <p className="text-sm text-vn-muted">Ainda não guardou favoritos.</p>
              <Link href="/produtos" className="text-vn-accent text-sm hover:underline mt-1.5 inline-block">
                Ver produtos
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 p-4">
              {customer.wishlists.map(({ product: p }) => (
                <Link key={p.id} href={`/produtos/${p.slug}`} className="group">
                  <div className="aspect-square bg-white rounded-2xl overflow-hidden border border-vn-border group-hover:border-orange-500/40 transition-colors mb-1.5">
                    {p.images[0] ? (
                      <Image src={p.images[0]} alt={p.name} width={200} height={200} className="w-full h-full object-contain p-2" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-vn-muted/40">
                        <Package className="w-8 h-8" />
                      </div>
                    )}
                  </div>
                  <p className="text-xs font-medium text-vn-text truncate">{p.name}</p>
                  <p className="text-sm font-bold text-vn-accent">{formatCurrency(Number(p.salePrice ?? p.price))}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Default address */}
      {customer.addresses[0] && (
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold text-vn-text flex items-center gap-2 text-sm">
              <MapPin className="w-4 h-4 text-vn-accent" /> Endereço principal
            </h2>
            <Link href="/conta/enderecos" className="text-xs text-vn-accent hover:underline">
              Gerir endereços
            </Link>
          </div>
          <div className="bg-vn-hover rounded-xl p-3.5 text-sm text-vn-muted border border-vn-border">
            <p className="font-semibold text-vn-text">{customer.addresses[0].label}</p>
            <p className="mt-0.5">{customer.addresses[0].street}</p>
            <p>{customer.addresses[0].district && `${customer.addresses[0].district}, `}{customer.addresses[0].municipality ?? customer.addresses[0].city}, {customer.addresses[0].province}</p>
          </div>
        </div>
      )}

    </div>
  )
}
