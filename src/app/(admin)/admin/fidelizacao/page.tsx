import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { LoyaltyManager } from './LoyaltyManager'

export const metadata: Metadata = { title: 'Pontos' }

export default function FidelizacaoAdminPage() {
  return (
    <AdminPage title="Pontos" subtitle="Pontos e níveis dos clientes.">
      <LoyaltyManager />
    </AdminPage>
  )
}
