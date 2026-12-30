import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { ReviewsModerationManager } from './ReviewsModerationManager'

export const metadata: Metadata = { title: 'Avaliações' }

export default function AvaliacoesPage() {
  return (
    <AdminPage title="Avaliações" subtitle="Aprove ou recuse o que os clientes escreveram sobre os produtos.">
      <ReviewsModerationManager />
    </AdminPage>
  )
}
