import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { AffiliatesManager } from './AffiliatesManager'
import { PayoutsPanel } from './PayoutsPanel'

export const metadata: Metadata = { title: 'Afiliados' }

export default function AfiliadosPage() {
  return (
    <AdminPage title="Afiliados" subtitle="Candidaturas, comissões e pagamentos.">
      <div className="space-y-6">
        <PayoutsPanel />
        <AffiliatesManager />
      </div>
    </AdminPage>
  )
}
