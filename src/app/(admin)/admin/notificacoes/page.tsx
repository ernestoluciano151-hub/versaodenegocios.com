import type { Metadata } from 'next'
import { AdminPage } from '@/components/admin/AdminPage'
import { WhatsAppManager } from './WhatsAppManager'

export const metadata: Metadata = { title: 'Mensagens de WhatsApp' }

export default function NotificacoesPage() {
  return (
    <AdminPage title="Mensagens de WhatsApp" subtitle="Ligação, modelos de mensagem e histórico.">
      <WhatsAppManager />
    </AdminPage>
  )
}
