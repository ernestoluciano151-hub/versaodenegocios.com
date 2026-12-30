'use client'

import Image from 'next/image'
import Link from 'next/link'
import { ShoppingCart } from 'lucide-react'
import { useCartStore } from '@/store/cart'
import { useUIStore } from '@/store/ui'
import { formatCurrency, calculateDiscount } from '@/lib/utils'
import { memo, useCallback } from 'react'
import { trackEvent } from '@/components/store/AnalyticsTracker'
import { track, CURRENCY } from '@/lib/metaPixel'
import { WishlistButton } from './WishlistButton'

interface ProductCardProps {
  id: string
  name: string
  slug: string
  brand: string
  price: number
  salePrice?: number | null
  images: string[]
  stock: number
  isNew?: boolean
  isBestseller?: boolean
  /** Vendido por uma loja parceira */
  partner?: boolean
}

export const ProductCard = memo(function ProductCard({
  id, name, slug, brand, price, salePrice, images, stock, isNew, isBestseller, partner,
}: ProductCardProps) {
  const { addItem } = useCartStore()
  const { openCart } = useUIStore()

  const discountPercent = salePrice ? calculateDiscount(price, salePrice) : 0
  const image = images[0] ?? '/logo-vidro.png'
  const soldOut = stock <= 0

  const handleAddToCart = useCallback(() => {
    addItem({ id, productId: id, name, brand, slug, image, price, salePrice: salePrice ?? undefined, quantity: 1, stock, partner })
    openCart()
    trackEvent('add_to_cart', { productId: id })
    track('AddToCart', {
      content_ids: [slug],
      content_type: 'product',
      content_name: name,
      contents: [{ id: slug, quantity: 1 }],
      value: salePrice ?? price,
      currency: CURRENCY,
    })
  }, [id, name, brand, slug, image, price, salePrice, stock, partner, addItem, openCart])

  return (
    <article className="vn-card group relative flex flex-col p-2.5 sm:p-4 transition-shadow hover:shadow-lg">
      {/* Fundo sempre claro: as fotografias dos produtos têm fundo branco */}
      <div className="relative aspect-square rounded-2xl bg-white overflow-hidden">
        <Image
          src={image}
          alt=""
          fill
          className={`object-contain p-3 transition-transform duration-300 group-hover:scale-105 ${soldOut ? 'opacity-50' : ''}`}
          sizes="(max-width: 768px) 50vw, (max-width: 1024px) 33vw, 25vw"
        />
        {/* Poucas etiquetas, para não tapar a fotografia */}
        <div className="absolute top-2 left-2 right-12 flex flex-wrap gap-1 text-[11px] font-bold">
          {soldOut ? (
            <span className="rounded-full bg-vn-ink text-white px-2.5 py-0.5">Esgotado</span>
          ) : (
            <>
              {discountPercent > 0 && <span className="rounded-full bg-orange-500 text-vn-ink px-2.5 py-0.5">-{discountPercent}%</span>}
              {isNew && <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5">Novo</span>}
              {isBestseller && !isNew && discountPercent <= 0 && <span className="rounded-full bg-orange-100 text-orange-800 px-2.5 py-0.5">Mais vendido</span>}
            </>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-3 px-1">
        <p className="text-xs text-vn-muted truncate">{brand.trim()}</p>
        <h3 className="text-sm font-semibold text-vn-text line-clamp-2 leading-snug min-h-10 mt-0.5">
          <Link
            href={`/produtos/${slug}`}
            onClick={() => trackEvent('product_view', { productId: id })}
            className="after:absolute after:inset-0 after:rounded-3xl"
          >
            {name}
          </Link>
        </h3>
        <div className="mt-auto pt-2 flex items-end justify-between gap-1">
          <div className="min-w-0">
            {salePrice ? <p className="text-xs text-vn-muted line-through">{formatCurrency(price)}</p> : null}
            <p className="text-[15px] sm:text-lg font-bold text-vn-text leading-tight">{formatCurrency(salePrice ?? price)}</p>
          </div>
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={soldOut}
            className="relative z-10 flex-shrink-0 w-10 h-10 rounded-full bg-orange-500 hover:bg-orange-400 text-vn-ink flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed active:scale-95"
            aria-label={`Adicionar ao carrinho: ${name}`}
          >
            <ShoppingCart className="w-4 h-4" aria-hidden />
          </button>
        </div>
      </div>

      <WishlistButton
        productId={id}
        className="absolute z-10 top-4 right-4 sm:top-6 sm:right-6 w-9 h-9 rounded-full bg-white/90 border border-gray-200 text-gray-600 hover:text-red-500 flex items-center justify-center"
      />
    </article>
  )
})

export function ProductCardSkeleton() {
  return (
    <div className="vn-card p-2.5 sm:p-4">
      <div className="skeleton aspect-square rounded-2xl" />
      <div className="pt-3 px-1 space-y-2">
        <div className="skeleton h-3 w-16 rounded" />
        <div className="skeleton h-4 rounded" />
        <div className="skeleton h-5 w-24 rounded" />
      </div>
    </div>
  )
}
