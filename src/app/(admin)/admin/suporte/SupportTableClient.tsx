'use client'

import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ReplyForm } from './ReplyForm'

interface Ticket {
  id: string
  subject: string
  status: string
  createdAt: string
  customer: { name: string; email: string } | null
  adminReply: string | null
}

interface StatusConfig {
  label: string
  variant: 'default' | 'warning' | 'success' | 'secondary'
}

interface Props {
  tickets: Ticket[]
  statusConfig: Record<string, StatusConfig>
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('pt-AO', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function SupportTableClient({ tickets: initial, statusConfig }: Props) {
  const [tickets, setTickets] = useState(initial)
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null)

  const handleSuccess = () => {
    setActiveTicket(null)
    window.location.reload()
  }

  if (tickets.length === 0) {
    return (
      <div className="text-center py-12 text-vn-muted text-sm">
        Nenhum ticket de suporte encontrado.
      </div>
    )
  }

  return (
    <>
      {activeTicket && (
        <ReplyForm
          ticketId={activeTicket.id}
          ticketSubject={activeTicket.subject}
          currentStatus={activeTicket.status}
          onClose={() => setActiveTicket(null)}
          onSuccess={handleSuccess}
        />
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-vn-border bg-vn-hover">
            <tr>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Cliente</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Assunto</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Estado</th>
              <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Data</th>
              <th className="py-3 px-4" />
            </tr>
          </thead>
          <tbody className="divide-y divide-vn-border">
            {tickets.map((ticket) => {
              const cfg = statusConfig[ticket.status] ?? { label: ticket.status, variant: 'secondary' as const }
              return (
                <tr key={ticket.id} className="hover:bg-vn-hover">
                  <td className="py-3 px-4">
                    <p className="font-medium text-vn-text">{ticket.customer?.name ?? '-'}</p>
                    <p className="text-xs text-vn-muted">{ticket.customer?.email ?? '-'}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-vn-text line-clamp-2 max-w-xs">{ticket.subject}</p>
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant={cfg.variant}>{cfg.label}</Badge>
                  </td>
                  <td className="py-3 px-4 text-xs text-vn-muted">{formatDate(ticket.createdAt)}</td>
                  <td className="py-3 px-4">
                    <Button size="sm" variant="outline" onClick={() => setActiveTicket(ticket)}>
                      Responder
                    </Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}
