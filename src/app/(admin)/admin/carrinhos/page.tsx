import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { AbandonedCartsManager } from './AbandonedCartsManager'

export const metadata: Metadata = { title: 'Carrinhos abandonados' }

export default function AbandonedCartsPage() {
  return (
    <AdminPage title="Carrinhos abandonados" subtitle="Clientes que deixaram produtos no carrinho há mais de 1 hora.">
      <AbandonedCartsManager />
    </AdminPage>
  )
}
