import type { Metadata } from 'next'
import { CatalogPage } from '@/components/courses/CatalogPage'
import { ON_SALE } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  // Fora do Google enquanto não houver nada publicado
  const open = await prisma.product.count({ where: { ...ON_SALE, kind: 'course' } })
  return { title: 'Cursos', description: 'Cursos online na VN Commerce. Aprenda ao seu ritmo.', robots: open > 0 ? undefined : { index: false, follow: true } }
}

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <CatalogPage kind="course" searchParams={await searchParams} />
}
