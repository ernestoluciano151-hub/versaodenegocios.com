'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShoppingCart, Minus, Plus } from 'lucide-react'
import { WishlistButton } from '@/components/store/WishlistButton'
import { useCartStore } from '@/store/cart'
import { useUIStore } from '@/store/ui'
import { formatCurrency } from '@/lib/utils'
import { track, CURRENCY } from '@/lib/metaPixel'

interface Product {
  id: string
  name: string
  slug: string
  brand: string
  price: number
  salePrice?: number
  images: string[]
  stock: number
}

export function AddToCartSection({ product }: { product: Product }) {
  const [quantity, setQuantity] = useState(1)
  const { addItem } = useCartStore()
  const { openCart } = useUIStore()
  const router = useRouter()

  const inStock = product.stock > 0
  const unitPrice = product.salePrice ?? product.price

  function add() {
    addItem({
      id: product.id,
      productId: product.id,
      name: product.name,
      brand: product.brand,
      slug: product.slug,
      image: product.images[0] ?? '/logo-vidro.png',
      price: product.price,
      salePrice: product.salePrice,
      quantity,
      stock: product.stock,
    })
    track('AddToCart', {
      content_ids: [product.slug],
      content_type: 'product',
      content_name: product.name,
      contents: [{ id: product.slug, quantity }],
      value: unitPrice * quantity,
      currency: CURRENCY,
    })
  }

  function handleAddToCart() {
    add()
    openCart()
  }

  // O InitiateCheckout é registado ao chegar a /checkout, por isso aqui só
  // conta como adicionado ao carrinho.
  function handleBuyNow() {
    add()
    router.push('/checkout')
  }

  return (
    <>
      {inStock ? (
        <div className="flex items-center gap-3 mb-5">
          <span className="text-sm font-semibold text-vn-text">Quantidade</span>
          <div className="flex items-center rounded-full border border-vn-border bg-vn-solid text-vn-text">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-vn-hover disabled:opacity-40"
              aria-label="Menos um"
            >
              <Minus className="w-4 h-4" aria-hidden />
            </button>
            <span className="w-8 text-center font-bold" aria-live="polite">{quantity}</span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
              disabled={quantity >= product.stock}
              className="w-11 h-11 flex items-center justify-center rounded-full hover:bg-vn-hover disabled:opacity-40"
              aria-label="Mais um"
            >
              <Plus className="w-4 h-4" aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <p className="mb-5 text-sm text-vn-muted">Este produto esgotou. Guarde-o nos favoritos ou peça-nos para o encomendar.</p>
      )}

      <div className="hidden md:flex flex-wrap gap-3">
        <button type="button" onClick={handleBuyNow} disabled={!inStock} className="vn-btn flex-1 whitespace-nowrap">
          Comprar agora
        </button>
        <button type="button" onClick={handleAddToCart} disabled={!inStock} className="vn-btn-soft flex-1 whitespace-nowrap">
          <ShoppingCart className="w-4 h-4" aria-hidden /> Adicionar ao carrinho
        </button>
      </div>

      <WishlistButton
        productId={product.id}
        withLabel
        className="mt-3 inline-flex items-center gap-2 py-2 text-sm font-semibold text-vn-muted hover:text-vn-accent"
      />

      {/* Telemóvel: a compra fica sempre à mão, no lugar da barra de navegação */}
      <div className="md:hidden fixed inset-x-3 bottom-3 z-30 vn-glass rounded-full p-1.5 flex gap-2 mb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={handleAddToCart}
          disabled={!inStock}
          className="vn-btn-soft w-14 flex-shrink-0 px-0"
          aria-label="Adicionar ao carrinho"
        >
          <ShoppingCart className="w-5 h-5" aria-hidden />
        </button>
        <button type="button" onClick={handleBuyNow} disabled={!inStock} className="vn-btn flex-1 px-3 whitespace-nowrap">
          {inStock ? `Comprar agora · ${formatCurrency(unitPrice * quantity)}` : 'Esgotado'}
        </button>
      </div>
    </>
  )
}
