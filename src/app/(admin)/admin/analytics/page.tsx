import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { AnalyticsDashboard } from './AnalyticsDashboard'
import { LeadsAndFraudManager } from './LeadsAndFraudManager'

export const metadata: Metadata = { title: 'Visitas e conversão' }

export default function AnalyticsPage() {
  return (
    <AdminPage title="Visitas e conversão" subtitle="O que os clientes vêem e compram.">
      <AnalyticsDashboard />
      <h2 className="text-lg font-bold text-vn-text mt-8 mb-4">Contactos, fraude e visualizações</h2>
      <LeadsAndFraudManager />
    </AdminPage>
  )
}
