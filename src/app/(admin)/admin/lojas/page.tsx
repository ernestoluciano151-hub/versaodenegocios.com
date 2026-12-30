import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { StoreTabs } from './StoreTabs'

export const metadata: Metadata = { title: 'Lojas parceiras' }

export default async function LojasPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba } = await searchParams
  return (
    <AdminPage title="Lojas parceiras" subtitle="Quem vende na sua loja, o que põe à venda e quanto tem a receber.">
      <StoreTabs key={aba} initial={aba} />
    </AdminPage>
  )
}
