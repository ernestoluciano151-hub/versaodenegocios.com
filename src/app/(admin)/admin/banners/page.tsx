import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { HeroBannerManager } from './HeroBannerManager'

export const metadata: Metadata = { title: 'Banners' }

export default function BannersPage() {
  return (
    <AdminPage title="Banners" subtitle="As imagens grandes no topo da página inicial.">
      <HeroBannerManager />
    </AdminPage>
  )
}
