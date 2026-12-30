import { ProductGridSkeleton } from '@/components/store/ProductGrid'

export default function ProdutosLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="skeleton h-9 w-56 rounded-xl mb-7" />
      <div className="lg:flex lg:gap-8">
        <div className="skeleton hidden lg:block w-64 h-96 flex-shrink-0 rounded-3xl" />
        <div className="flex-1 min-w-0">
          <ProductGridSkeleton count={8} />
        </div>
      </div>
    </div>
  )
}
