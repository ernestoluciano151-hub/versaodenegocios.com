import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { DigitalPanel } from '@/components/courses/DigitalPanel'

export const metadata: Metadata = { title: 'Cursos e infoprodutos' }

export default async function CursosPage({ searchParams }: { searchParams: Promise<{ abrir?: string }> }) {
  return (
    <AdminPage title="Cursos e infoprodutos" subtitle="Os da VN Commerce. Os das lojas parceiras revêem-se em Lojas parceiras.">
      <DigitalPanel editing={(await searchParams).abrir} />
    </AdminPage>
  )
}
