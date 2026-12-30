import type { Product } from '@prisma/client'
import { isPartner } from '@/lib/stores/partner'
import { ProductCard, ProductCardSkeleton } from './ProductCard'

const GRID = 'grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5'

/** Grelha de produtos. Só passa ao browser os campos que o cartão mostra. */
export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className={GRID}>
      {products.map((p) => (
        <ProductCard
          key={p.id}
          id={p.id}
          name={p.name}
          slug={p.slug}
          brand={p.brand}
          price={Number(p.price)}
          salePrice={p.salePrice ? Number(p.salePrice) : null}
          images={p.images.slice(0, 1)}
          stock={p.stock}
          isNew={p.isNew}
          isBestseller={p.isBestseller}
          partner={isPartner(p.storeId)}
        />
      ))}
    </div>
  )
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className={GRID}>
      {Array.from({ length: count }, (_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  )
}
