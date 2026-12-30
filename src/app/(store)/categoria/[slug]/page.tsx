export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { ChevronRight } from 'lucide-react'
import { Pagination } from '@/components/store/Pagination'
import { ProductGrid } from '@/components/store/ProductGrid'

const PAGE_SIZE = 24

// ─── generateMetadata ─────────────────────────────────────────────────────────
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const category = await prisma.category.findUnique({ where: { slug } })
  if (!category || category.deletedAt || !category.isVisible || !category.active) {
    return { title: 'Categoria não encontrada' }
  }
  return {
    title: category.seoTitle || category.name,
    description: category.seoDescription || category.description || '',
    keywords: category.seoKeywords ?? undefined,
    openGraph: {
      images: [category.ogImage || category.image || ''].filter(Boolean),
    },
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ page?: string }>
}) {
  const { slug } = await params
  const sp = await searchParams
  const page = Math.max(1, parseInt(sp?.page ?? '1', 10) || 1)

  // 1. Fetch category
  const category = await prisma.category.findUnique({
    where: { slug },
    include: {
      parent: { select: { name: true, slug: true } },
    },
  })

  if (
    !category ||
    category.deletedAt != null ||
    !category.isVisible ||
    !category.active
  ) {
    return notFound()
  }

  // 2. Fetch products (paginated)
  const where = { categoryId: category.id, active: true, deletedAt: null, visibility: 'visible' as const }
  const [products, totalProducts] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      skip: (page - 1) * PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ])
  const totalPages = Math.ceil(totalProducts / PAGE_SIZE)

  // 3. Fetch subcategories
  const subcategories = await prisma.category.findMany({
    where: {
      parentId: category.id,
      isVisible: true,
      active: true,
      deletedAt: null,
    },
    orderBy: { displayOrder: 'asc' },
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
      <nav className="flex flex-wrap items-center gap-1.5 text-sm text-vn-muted mb-5" aria-label="Está em">
        <Link href="/" className="hover:text-vn-accent">Início</Link>
        <ChevronRight className="w-3.5 h-3.5" aria-hidden />
        {category.parent && (
          <>
            <Link href={`/categoria/${category.parent.slug}`} className="hover:text-vn-accent">{category.parent.name}</Link>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden />
          </>
        )}
        <span className="font-semibold text-vn-text">{category.name}</span>
      </nav>

      {/* Com imagem de banner no admin, o título fica por cima dela */}
      <header
        className={`relative overflow-hidden rounded-3xl mb-8 px-6 sm:px-10 ${category.bannerDesktop ? 'bg-cover bg-center text-white py-16 md:py-20' : 'vn-glass text-vn-text py-8 md:py-10'}`}
        style={category.bannerDesktop ? { backgroundImage: `url(${category.bannerDesktop})` } : undefined}
      >
        {category.bannerDesktop && <div className="absolute inset-0 bg-black/50" />}
        <div className="relative">
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight">{category.name}</h1>
          {category.description && <p className="mt-2 max-w-2xl opacity-85">{category.description}</p>}
          <p className="mt-2 text-sm font-semibold opacity-85">{totalProducts === 1 ? '1 produto' : `${totalProducts} produtos`}</p>
        </div>
      </header>

      {subcategories.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto pb-2 mb-6" aria-label="Subcategorias">
          {subcategories.map((sub) => (
            <li key={sub.id} className="flex-shrink-0">
              <Link href={`/categoria/${sub.slug}`} className="vn-btn-soft min-h-10 py-2 px-5">{sub.name}</Link>
            </li>
          ))}
        </ul>
      )}

      {products.length === 0 ? (
        <div className="vn-card px-6 py-16 text-center">
          <p className="text-lg font-bold text-vn-text mb-1">Ainda não há produtos nesta categoria</p>
          <p className="text-sm text-vn-muted mb-6">Volte mais tarde ou peça-nos o produto que procura.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/produtos" className="vn-btn">Ver todos os produtos</Link>
            <Link href="/conta/encomendas-personalizadas" className="vn-btn-soft">Pedir um produto</Link>
          </div>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}

      <Pagination page={page} totalPages={totalPages} href={(p) => `/categoria/${category.slug}?page=${p}`} />
    </div>
  )
}
