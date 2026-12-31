import type { Metadata } from 'next'
import { ToastProvider } from '@/components/ui/toast'
import { prisma } from '@/lib/prisma'
import { StoreHome } from './StoreHome'

export const metadata: Metadata = { title: 'A minha loja' }
export const dynamic = 'force-dynamic'

export default async function ContaLojaPage({ searchParams }: { searchParams: Promise<{ aba?: string; editar?: string; vender?: string }> }) {
  const { aba, editar, vender } = await searchParams
  const categories = await prisma.category.findMany({
    where: { active: true, deletedAt: null },
    select: { id: true, name: true, parent: { select: { name: true } } },
    orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
  })
  return (
    <ToastProvider>
      <StoreHome
        key={`${aba}-${editar}`} initialTab={aba} editing={editar} digital={vender === 'cursos'}
        categories={categories.map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name}, ${c.name}` : c.name }))}
      />
    </ToastProvider>
  )
}
