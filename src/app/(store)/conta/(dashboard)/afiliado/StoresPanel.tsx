'use client'

import { useState } from 'react'
import { CheckCircle, Clock, Store as StoreIcon, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'

export interface AffiliateStoreInfo {
  id: string
  name: string
  description: string | null
  affiliatesOpen: boolean
  /** Produtos com comissão */
  products: number
  affiliation: { status: 'pending' | 'active' | 'inactive' | 'suspended'; reason: string | null } | null
}

const STATUS = {
  pending: { label: 'À espera de resposta', icon: Clock, color: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300' },
  active: { label: 'Aprovado', icon: CheckCircle, color: 'bg-green-500/15 text-green-700 dark:text-green-300' },
  inactive: { label: 'Não aceite', icon: XCircle, color: 'bg-red-500/15 text-red-700 dark:text-red-300' },
  suspended: { label: 'Suspenso', icon: XCircle, color: 'bg-red-500/15 text-red-700 dark:text-red-300' },
} as const

/** Lojistas a quem se pode pedir afiliação, e a resposta de cada um. */
export function StoresPanel({ stores, onChange }: { stores: AffiliateStoreInfo[]; onChange: () => Promise<void> }) {
  const [asking, setAsking] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)

  async function request(storeId: string) {
    setSending(true)
    setError('')
    try {
      const res = await fetch('/api/conta/affiliate/stores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storeId, message }),
      })
      if (!res.ok) {
        setError((await res.json().catch(() => null))?.error ?? 'Não conseguimos enviar o pedido. Tente de novo.')
        return
      }
      setAsking('')
      setMessage('')
      await onChange()
    } catch {
      setError('Sem ligação. Tente de novo.')
    } finally {
      setSending(false)
    }
  }

  return (
    <ul className="space-y-4">
      {stores.map((store) => {
        const status = store.affiliation ? STATUS[store.affiliation.status] : null
        const canAsk = store.affiliatesOpen && (!store.affiliation || store.affiliation.status === 'inactive')
        return (
          <li key={store.id} className="bg-vn-solid rounded-3xl border border-vn-border p-5">
            <div className="flex flex-wrap items-start gap-4">
              <span className="w-12 h-12 rounded-2xl bg-orange-500/15 flex items-center justify-center flex-shrink-0">
                <StoreIcon className="w-6 h-6 text-vn-accent" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-vn-text">{store.name}</h3>
                {store.description && <p className="text-sm text-vn-muted">{store.description}</p>}
                <p className="text-sm text-vn-muted mt-1">
                  {store.products === 0 ? 'Ainda não há produtos com comissão.' : store.products === 1 ? '1 produto com comissão.' : `${store.products} produtos com comissão.`}
                </p>
              </div>
              {status && (
                <span className={`inline-flex items-center gap-1.5 text-sm px-3 py-1 rounded-full font-medium ${status.color}`}>
                  <status.icon className="w-4 h-4" /> {status.label}
                </span>
              )}
              {canAsk && asking !== store.id && (
                <Button size="sm" onClick={() => { setError(''); setAsking(store.id) }}>
                  {store.affiliation ? 'Pedir outra vez' : 'Pedir afiliação'}
                </Button>
              )}
            </div>

            {store.affiliation?.reason && <p className="text-sm text-vn-muted mt-3">Motivo: {store.affiliation.reason}</p>}
            {store.affiliation?.status === 'pending' && <p className="text-sm text-vn-muted mt-3">A loja está a ver o seu pedido. Avisamos nas suas notificações.</p>}
            {!store.affiliatesOpen && !store.affiliation && <p className="text-sm text-vn-muted mt-3">Neste momento não está a aceitar novos afiliados.</p>}

            {asking === store.id && (
              <form onSubmit={(e) => { e.preventDefault(); request(store.id) }} className="mt-4 space-y-3">
                <div>
                  <label htmlFor={`msg-${store.id}`} className="text-sm font-medium text-vn-text block mb-1">Como vai divulgar os produtos? (opcional)</label>
                  <Textarea id={`msg-${store.id}`} rows={3} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Por exemplo: tenho uma página no Instagram sobre tecnologia." />
                </div>
                {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
                <div className="flex gap-2">
                  <Button type="submit" size="sm" loading={sending}>Enviar pedido</Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => setAsking('')}>Voltar</Button>
                </div>
              </form>
            )}
          </li>
        )
      })}
    </ul>
  )
}
