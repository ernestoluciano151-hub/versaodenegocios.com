import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { AffiliateTabs } from './AffiliateTabs'

export const metadata: Metadata = { title: 'Afiliados' }

export default function AfiliadosPage() {
  return (
    <AdminPage title="Afiliados" subtitle="Quem vende por si, quanto ganha e o que falta pagar.">
      <AffiliateTabs />
    </AdminPage>
  )
}
