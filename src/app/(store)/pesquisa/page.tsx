export const dynamic = 'force-dynamic'

import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import Link from 'next/link'
import { ProductGrid } from '@/components/store/ProductGrid'
import { SearchInput } from './SearchInput'

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }): Promise<Metadata> {
  const { q } = await searchParams
  return {
    title: q ? `Pesquisa por "${q}"` : 'Pesquisa',
    description: q ? `Resultados de pesquisa para "${q}" na VN Commerce.` : 'Pesquise produtos na VN Commerce.',
  }
}

export default async function PesquisaPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  const query = q?.trim() ?? ''

  const products = query.length >= 2
    ? await prisma.product.findMany({
        where: {
          active: true,
          visibility: 'visible',
          deletedAt: null,
          OR: [
            { name: { contains: query, mode: 'insensitive' } },
            { brand: { contains: query, mode: 'insensitive' } },
            { description: { contains: query, mode: 'insensitive' } },
            { sku: { contains: query, mode: 'insensitive' } },
          ],
        },
        orderBy: { isBestseller: 'desc' },
        take: 48,
      })
    : []

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <div className="max-w-2xl mx-auto mb-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-5 text-center">O que procura?</h1>
        <SearchInput key={query} initialValue={query} />
      </div>

      {query.length < 2 ? (
        <p className="text-center text-vn-muted">Escreva o nome ou a marca do produto.</p>
      ) : products.length === 0 ? (
        <div className="vn-card max-w-2xl mx-auto px-6 py-14 text-center">
          <p className="text-lg font-bold text-vn-text mb-1">Não encontrámos &quot;{query}&quot;</p>
          <p className="text-sm text-vn-muted mb-6">Tente outra palavra. Se não tivermos, podemos encomendar por si.</p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/produtos" className="vn-btn">Ver todos os produtos</Link>
            <Link href="/conta/encomendas-personalizadas" className="vn-btn-soft">Pedir um produto</Link>
          </div>
        </div>
      ) : (
        <>
          <p className="text-sm text-vn-muted mb-5">
            {products.length === 1 ? '1 resultado' : `${products.length} resultados`} para &quot;{query}&quot;
          </p>
          <ProductGrid products={products} />
        </>
      )}
    </div>
  )
}
