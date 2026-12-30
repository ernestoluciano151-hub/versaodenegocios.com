import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { AffiliatesManager } from './AffiliatesManager'

export const metadata: Metadata = { title: 'Afiliados' }

export default function AfiliadosPage() {
  return (
    <AdminPage title="Afiliados" subtitle="Candidaturas, comissões e pagamentos.">
      <AffiliatesManager />
    </AdminPage>
  )
}
