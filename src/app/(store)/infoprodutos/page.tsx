import type { Metadata } from 'next'
import { CatalogPage } from '@/components/courses/CatalogPage'
import { ON_SALE } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  // Fora do Google enquanto não houver nada publicado
  const open = await prisma.product.count({ where: { ...ON_SALE, kind: 'download' } })
  return { title: 'Infoprodutos', description: 'Livros digitais, modelos e guias para descarregar na VN Commerce.', robots: open > 0 ? undefined : { index: false, follow: true } }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <CatalogPage kind="download" searchParams={await searchParams} />
}
