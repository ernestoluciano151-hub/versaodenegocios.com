'use client'
import { useState, useEffect, useCallback } from 'react'
import { ShoppingCart, RefreshCw, ChevronLeft, ChevronRight, User, Package, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface CartItem {
  id: string
  quantity: number
  product: {
    id: string
    name: string
    price: number
    salePrice: number | null
    images: string[]
    slug: string
  }
}

interface Cart {
  id: string
  sessionId: string | null
  updatedAt: string
  guestName: string | null
  guestEmail: string | null
  guestPhone: string | null
  customer: { id: string; name: string; email: string; phone: string | null } | null
  items: CartItem[]
}

/** Normaliza um número de telemóvel angolano para o formato wa.me (só dígitos, com indicativo 244) */
function toWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.startsWith('244')) return digits
  if (digits.startsWith('0')) return `244${digits.slice(1)}`
  return `244${digits}`
}

interface ApiResponse {
  carts: Cart[]
  total: number
  page: number
  pages: number
}

function formatAOA(value: number) {
  return new Intl.NumberFormat('pt-AO', { style: 'currency', currency: 'AOA' }).format(value)
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime()
  const h = Math.floor(diff / 3_600_000)
  const d = Math.floor(h / 24)
  if (d > 0) return `há ${d} dia${d > 1 ? 's' : ''}`
  return `há ${h}h`
}

export function AbandonedCartsManager() {
  const [data, setData] = useState<ApiResponse | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback(async (p: number) => {
    setLoading(true)
    const res = await fetch(`/api/admin/carts?page=${p}`)
    const json = await res.json()
    setData(json)
    setLoading(false)
  }, [])

  useEffect(() => { load(page) }, [load, page])

  const cartTotal = (items: CartItem[]) =>
    items.reduce((sum, i) => sum + (i.product.salePrice ?? i.product.price) * i.quantity, 0)

  if (!data) return (
    <div className="animate-pulse space-y-3">
      {[1, 2, 3].map(i => <div key={i} className="h-20 bg-vn-hover rounded-xl" />)}
    </div>
  )

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ShoppingCart className="w-5 h-5 text-vn-accent" />
          <span className="font-medium text-vn-text">{data.total} carrinhos abandonados</span>
        </div>
        <Button variant="outline" size="sm" onClick={() => load(page)} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {data.carts.length === 0 ? (
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-12 text-center">
          <ShoppingCart className="w-12 h-12 text-vn-muted/40 mx-auto mb-3" />
          <p className="text-vn-muted">Nenhum carrinho abandonado.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.carts.map((cart) => (
            <div key={cart.id} className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
              {/* Summary row */}
              <button
                onClick={() => setExpanded(expanded === cart.id ? null : cart.id)}
                className="w-full flex items-center gap-4 p-4 text-left hover:bg-vn-hover transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-orange-500/15 flex items-center justify-center flex-shrink-0">
                  {cart.customer || cart.guestName || cart.guestEmail || cart.guestPhone ? (
                    <User className="w-5 h-5 text-vn-accent" />
                  ) : (
                    <ShoppingCart className="w-5 h-5 text-vn-muted" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-vn-text truncate">
                    {cart.customer?.name ?? cart.guestName ?? 'Visitante anónimo'}
                  </p>
                  <p className="text-xs text-vn-muted truncate">
                    {cart.customer?.email ?? cart.guestEmail ?? cart.guestPhone
                      ?? (cart.sessionId ? `Sessão: ${cart.sessionId.slice(0, 12)}…` : 'Sem identificação')}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-semibold text-vn-text">{formatAOA(cartTotal(cart.items))}</p>
                  <p className="text-xs text-vn-muted flex items-center gap-1 justify-end">
                    <Clock className="w-3 h-3" />
                    {timeAgo(cart.updatedAt)}
                  </p>
                </div>
                <div className="ml-2">
                  <span className="text-xs bg-vn-hover text-vn-muted px-2 py-1 rounded-full">
                    {cart.items.length} {cart.items.length === 1 ? 'item' : 'itens'}
                  </span>
                </div>
              </button>

              {/* Expanded items */}
              {expanded === cart.id && (
                <div className="border-t border-vn-border px-4 pb-4 pt-3 space-y-3">
                  <p className="text-xs font-medium text-vn-muted uppercase tracking-wider">Itens no carrinho</p>
                  {cart.items.map((item) => (
                    <div key={item.id} className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-vn-hover rounded-lg overflow-hidden flex-shrink-0">
                        {item.product.images[0] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-contain p-1" />
                        ) : (
                          <Package className="w-5 h-5 text-vn-muted/40 m-auto" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-vn-text truncate">{item.product.name}</p>
                        <p className="text-xs text-vn-muted">Qtd: {item.quantity}</p>
                      </div>
                      <p className="text-sm font-medium text-vn-text flex-shrink-0">
                        {formatAOA((item.product.salePrice ?? item.product.price) * item.quantity)}
                      </p>
                    </div>
                  ))}
                  {(cart.customer?.phone ?? cart.guestPhone) && (
                    <p className="text-xs text-vn-muted">
                      Telefone: <span className="font-medium text-vn-text">{cart.customer?.phone ?? cart.guestPhone}</span>
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1">
                    {(cart.customer?.email ?? cart.guestEmail) && (
                      <a
                        href={`mailto:${cart.customer?.email ?? cart.guestEmail}?subject=O seu carrinho VN Commerce está à sua espera&body=Olá ${cart.customer?.name ?? cart.guestName ?? ''},%0A%0AVimos que deixou alguns artigos no seu carrinho. Ainda está interessado?%0A%0AClique aqui para finalizar a compra: https://vncomerce.com/carrinho%0A%0AObrigado,%0AEquipa VN Commerce`}
                        className="inline-flex items-center gap-2 text-sm text-vn-accent hover:text-vn-accent font-medium"
                      >
                        Enviar email de recuperação →
                      </a>
                    )}
                    {(cart.customer?.phone ?? cart.guestPhone) && (
                      <a
                        href={`https://wa.me/${toWhatsAppNumber((cart.customer?.phone ?? cart.guestPhone)!)}?text=${encodeURIComponent(`Olá ${cart.customer?.name ?? cart.guestName ?? ''}! Vimos que deixou alguns artigos no carrinho na VN Commerce. Ainda tem interesse? https://vncomerce.com/carrinho`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 text-sm text-green-700 dark:text-green-300 hover:text-green-700 dark:hover:text-green-300 font-medium"
                      >
                        Contactar via WhatsApp →
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {data.pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-vn-muted">Página {data.page} de {data.pages}</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}>
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
