'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Heart, ShoppingCart, Share2, Trash2, Loader2 } from 'lucide-react'
import { isPartner } from '@/lib/stores/partner'
import { useCartStore } from '@/store/cart'
import { formatCurrency } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

interface WishlistItem {
  id: string
  productId: string
  product: {
    id: string; name: string; slug: string; brand: string
    images: string[]; price: number; salePrice: number | null; stock: number; storeId: string | null
    category: { name: string }
  }
}

export default function ContaFavoritosPage() {
  const { addItem } = useCartStore()
  const [items, setItems] = useState<WishlistItem[]>([])
  const [loading, setLoading] = useState(true)
  const [removing, setRemoving] = useState<string | null>(null)

  async function load() {
    const res = await fetch('/api/conta/wishlist')
    if (res.ok) setItems(await res.json())
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function removeItem(productId: string) {
    setRemoving(productId)
    await fetch(`/api/conta/wishlist/${productId}`, { method: 'DELETE' })
    setItems(prev => prev.filter(i => i.productId !== productId))
    setRemoving(null)
  }

  async function shareList() {
    try {
      await navigator.share({ title: 'Os meus favoritos na VN Commerce', url: window.location.href })
    } catch {
      await navigator.clipboard.writeText(window.location.href)
      alert('Link copiado!')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-vn-text">Favoritos</h1>
          <p className="text-vn-muted text-sm mt-1">{items.length} produto{items.length !== 1 ? 's' : ''}</p>
        </div>
        {items.length > 0 && (
          <Button variant="ghost" onClick={shareList} className="gap-2 text-vn-muted">
            <Share2 className="w-4 h-4" /> Partilhar lista
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-vn-accent" /></div>
      ) : items.length === 0 ? (
        <div className="bg-vn-solid rounded-3xl border border-vn-border py-16 text-center">
          <Heart className="w-12 h-12 text-vn-muted/40 mx-auto mb-3" />
          <p className="text-vn-muted font-medium">Ainda não tem favoritos</p>
          <Link href="/produtos" className="text-vn-accent hover:underline text-sm mt-1 inline-block">Explorar produtos</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map(({ product: p, productId }) => (
            <div key={productId} className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden hover:shadow-sm transition-shadow">
              <Link href={`/produtos/${p.slug}`} className="block">
                <div className="aspect-square bg-vn-hover relative overflow-hidden">
                  {p.images[0] ? (
                    <Image src={p.images[0]} alt={p.name} fill className="object-contain p-4" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-vn-muted/40 text-xs">Sem imagem</div>
                  )}
                  {p.stock === 0 && (
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                      <Badge variant="destructive">Esgotado</Badge>
                    </div>
                  )}
                </div>
              </Link>
              <div className="p-4">
                <p className="text-xs text-vn-muted mb-0.5">{p.brand} · {p.category.name}</p>
                <Link href={`/produtos/${p.slug}`}>
                  <p className="font-medium text-vn-text text-sm line-clamp-2 hover:text-vn-accent">{p.name}</p>
                </Link>
                <div className="flex items-center gap-2 mt-2">
                  <span className="font-bold text-vn-accent">{formatCurrency(Number(p.salePrice ?? p.price))}</span>
                  {p.salePrice && <span className="text-xs text-vn-muted line-through">{formatCurrency(Number(p.price))}</span>}
                </div>
                <p className="text-xs mt-1 mb-3">
                  {p.stock > 0 ? <span className="text-green-700 dark:text-green-300">✓ Em stock ({p.stock} un.)</span> : <span className="text-red-700 dark:text-red-300">Esgotado</span>}
                </p>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => addItem({ id: p.id, productId: p.id, name: p.name, slug: p.slug, brand: p.brand, price: Number(p.price), salePrice: p.salePrice ? Number(p.salePrice) : undefined, image: p.images[0] ?? '', stock: p.stock, quantity: 1, partner: isPartner(p.storeId) })}
                    disabled={p.stock === 0}
                    className="flex-1 bg-orange-500 hover:bg-orange-400 text-xs"
                  >
                    <ShoppingCart className="w-3.5 h-3.5 mr-1" /> Adicionar
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeItem(productId)}
                    disabled={removing === productId}
                    className="text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-500/10"
                  >
                    {removing === productId ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
