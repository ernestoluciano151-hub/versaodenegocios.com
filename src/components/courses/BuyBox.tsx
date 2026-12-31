'use client'

import { useRouter } from 'next/navigation'
import { ShoppingCart } from 'lucide-react'
import { track, CURRENCY } from '@/lib/metaPixel'
import type { DigitalKind } from '@/lib/courses/rules'
import { formatCurrency } from '@/lib/utils'
import { useCartStore } from '@/store/cart'
import { useUIStore } from '@/store/ui'

interface Item { id: string; name: string; slug: string; author: string; kind: DigitalKind; image: string | null; price: number; salePrice: number | null; partner: boolean }

/** Botões de compra. No telemóvel ficam sempre à mão, em baixo. */
export function BuyBox({ item }: { item: Item }) {
  const { addItem } = useCartStore()
  const { openCart } = useUIStore()
  const router = useRouter()
  const price = item.salePrice ?? item.price

  function add() {
    addItem({
      id: item.id, productId: item.id, name: item.name, brand: item.author, slug: item.slug, image: item.image ?? '/logo-vidro.png',
      price: item.price, salePrice: item.salePrice ?? undefined, quantity: 1, stock: 1, partner: item.partner, kind: item.kind,
    })
    track('AddToCart', { content_ids: [item.slug], content_type: 'product', content_name: item.name, contents: [{ id: item.slug, quantity: 1 }], value: price, currency: CURRENCY })
  }
  const buy = () => { add(); router.push('/checkout') }
  const keep = () => { add(); openCart() }

  return (
    <>
      <div className="hidden md:grid gap-3">
        <button type="button" onClick={buy} className="vn-btn w-full">Comprar agora</button>
        <button type="button" onClick={keep} className="vn-btn-soft w-full"><ShoppingCart className="w-4 h-4" aria-hidden />Adicionar ao carrinho</button>
      </div>
      <div className="md:hidden fixed inset-x-3 bottom-3 z-30 vn-glass rounded-full p-1.5 flex gap-2 mb-[env(safe-area-inset-bottom)]">
        <button type="button" onClick={keep} className="vn-btn-soft w-14 flex-shrink-0 px-0" aria-label="Adicionar ao carrinho"><ShoppingCart className="w-5 h-5" aria-hidden /></button>
        <button type="button" onClick={buy} className="vn-btn flex-1 px-3 whitespace-nowrap">Comprar agora · {formatCurrency(price)}</button>
      </div>
    </>
  )
}
