export const dynamic = 'force-dynamic'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { formatCurrency } from '@/lib/utils'
import { Pagination } from '@/components/store/Pagination'
import { ProductGrid } from '@/components/store/ProductGrid'
import Link from 'next/link'
import { SearchX, X } from 'lucide-react'
import { ProductFilters } from './ProductFilters'
import { SortSelect } from './SortSelect'

export const metadata: Metadata = {
  title: 'Todos os produtos',
  description: 'Computadores, smartphones, acessórios e mais, com entrega em Luanda.',
}

interface SearchParams {
  search?: string
  categoria?: string
  marca?: string
  precoMin?: string
  precoMax?: string
  promocao?: string
  novo?: string
  destaque?: string
  disponivel?: string
  pagina?: string
  ordenar?: string
}

async function getProducts(params: SearchParams) {
  const page = Math.max(1, Math.floor(Number(params.pagina)) || 1)
  const limit = 20
  const skip = (page - 1) * limit

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const where: any = { kind: 'physical', active: true, visibility: 'visible', deletedAt: null }
  if (params.search) where.OR = [
    { name: { contains: params.search, mode: 'insensitive' } },
    { brand: { contains: params.search, mode: 'insensitive' } },
    { description: { contains: params.search, mode: 'insensitive' } },
  ]
  if (params.categoria) where.category = { slug: params.categoria }
  if (params.marca) where.brand = { contains: params.marca, mode: 'insensitive' }
  if (params.promocao === 'true') where.salePrice = { not: null }
  if (params.novo === 'true') where.isNew = true
  if (params.destaque === 'true') where.featured = true
  if (params.disponivel === 'true') where.stock = { gt: 0 }
  // O filtro usa o preço que o cliente paga: o de promoção, se houver
  const min = Number(params.precoMin) || undefined
  const max = Number(params.precoMax) || undefined
  if (min || max) {
    const range = { gte: min, lte: max }
    where.AND = [{ OR: [{ salePrice: range }, { salePrice: null, price: range }] }]
  }

  const orderBy =
    params.ordenar === 'preco-asc' ? { price: 'asc' as const }
    : params.ordenar === 'preco-desc' ? { price: 'desc' as const }
    : params.ordenar === 'nome' ? { name: 'asc' as const }
    : { createdAt: 'desc' as const }

  const [products, total, categories, brands] = await Promise.all([
    prisma.product.findMany({ where, orderBy, skip, take: limit }),
    prisma.product.count({ where }),
    prisma.category.findMany({ where: { active: true, isVisible: true, deletedAt: null, parentId: null }, select: { id: true, name: true, slug: true }, orderBy: { displayOrder: 'asc' } }),
    prisma.product.findMany({ where: { kind: 'physical', active: true, visibility: 'visible', deletedAt: null }, select: { brand: true }, distinct: ['brand'], orderBy: { brand: 'asc' } }),
  ])

  return { products, total, categories, brands: brands.map((b) => b.brand), page, totalPages: Math.ceil(total / limit) }
}

export default async function ProdutosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const { products, total, categories, brands, page, totalPages } = await getProducts(params)
  const category = categories.find((c) => c.slug === params.categoria)

  const activeFilters = [
    params.search && { label: `"${params.search}"`, key: 'search' },
    params.categoria && { label: category?.name ?? params.categoria, key: 'categoria' },
    params.marca && { label: params.marca, key: 'marca' },
    params.promocao === 'true' && { label: 'Em promoção', key: 'promocao' },
    params.novo === 'true' && { label: 'Novidades', key: 'novo' },
    params.disponivel === 'true' && { label: 'Em stock', key: 'disponivel' },
    params.destaque === 'true' && { label: 'Em destaque', key: 'destaque' },
    params.precoMin && { label: `Desde ${formatCurrency(Number(params.precoMin) || 0)}`, key: 'precoMin' },
    params.precoMax && { label: `Até ${formatCurrency(Number(params.precoMax) || 0)}`, key: 'precoMax' },
  ].filter(Boolean) as { label: string; key: string }[]

  // Ao mudar um filtro volta-se à primeira página
  function buildUrl(overrides: SearchParams) {
    const qs = new URLSearchParams()
    for (const [k, v] of Object.entries({ ...params, pagina: undefined, ...overrides })) {
      if (typeof v === 'string' && v) qs.set(k, v)
    }
    const text = qs.toString()
    return `/produtos${text ? `?${text}` : ''}`
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <div className="flex items-end justify-between gap-4 mb-5 md:mb-7">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-vn-text">{category?.name ?? 'Produtos'}</h1>
          <p className="text-sm text-vn-muted mt-1">{total === 1 ? '1 produto' : `${total} produtos`}</p>
        </div>
        <Suspense fallback={null}>
          <SortSelect />
        </Suspense>
      </div>

      <div className="lg:flex lg:gap-8">
        <Suspense fallback={<div className="hidden lg:block w-64 flex-shrink-0"><div className="skeleton h-96 rounded-3xl" /></div>}>
          <ProductFilters categories={categories} brands={brands} />
        </Suspense>

        <div className="flex-1 min-w-0">
          {activeFilters.length > 0 && (
            <ul className="flex flex-wrap gap-2 mb-5">
              {activeFilters.map((f) => (
                <li key={f.key}>
                  <Link
                    href={buildUrl({ [f.key]: undefined })}
                    aria-label={`Tirar o filtro ${f.label}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-orange-500 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-vn-text"
                  >
                    {f.label} <X className="w-3.5 h-3.5" aria-hidden />
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/produtos" className="inline-flex px-3 py-1.5 text-xs font-semibold text-vn-accent hover:underline">
                  Limpar tudo
                </Link>
              </li>
            </ul>
          )}

          {products.length === 0 ? (
            <div className="vn-card px-6 py-16 text-center">
              <SearchX className="w-10 h-10 mx-auto mb-4 text-vn-muted" aria-hidden />
              <p className="text-lg font-bold text-vn-text mb-1">Não encontrámos nenhum produto</p>
              <p className="text-sm text-vn-muted mb-6">Tire um filtro ou procure por outra palavra. Também podemos encomendar por si.</p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link href="/produtos" className="vn-btn">Ver todos os produtos</Link>
                <Link href="/conta/encomendas-personalizadas" className="vn-btn-soft">Pedir um produto</Link>
              </div>
            </div>
          ) : (
            <ProductGrid products={products} />
          )}

          <Pagination page={page} totalPages={totalPages} href={(p) => buildUrl({ pagina: String(p) })} />
        </div>
      </div>
    </div>
  )
}
