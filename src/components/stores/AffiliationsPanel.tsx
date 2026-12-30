'use client'

import { useCallback, useEffect, useState } from 'react'
import { UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { formatCurrency } from '@/lib/utils'
import { PanelState, type LoadState } from './PanelState'
import { Segmented } from './Segmented'

interface Affiliation {
  id: string
  status: 'pending' | 'active' | 'inactive' | 'suspended'
  message: string | null
  reason: string | null
  createdAt: string
  decidedAt: string | null
  decidedBy: string | null
  affiliate: {
    code: string
    totalClicks: number
    totalSales: number
    totalEarned: number | string
    customer: { name: string; email: string; phone: string | null; createdAt: string; ordersCount: number }
  }
}

type View = 'pendentes' | 'aprovados' | 'fechados'
type Action = 'aprovar' | 'recusar' | 'suspender'

const DONE: Record<Action, string> = {
  aprovar: 'Afiliado aprovado.',
  recusar: 'Pedido recusado.',
  suspender: 'Afiliado suspenso.',
}
const EMPTY: Record<View, string> = {
  pendentes: 'Não há pedidos à espera de resposta.',
  aprovados: 'Ainda não aprovou nenhum afiliado.',
  fechados: 'Ninguém foi recusado nem suspenso.',
}

const day = (value: string) => new Date(value).toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' })

/** `api`: onde estão as afiliações desta loja (admin ou painel do lojista). */
export function AffiliationsPanel({ api }: { api: string }) {
  const { addToast } = useToast()
  const [view, setView] = useState<View>('pendentes')
  const [list, setList] = useState<Affiliation[]>([])
  const [counts, setCounts] = useState<Record<View, number>>({ pendentes: 0, aprovados: 0, fechados: 0 })
  const [state, setState] = useState<LoadState>('loading')
  const [asking, setAsking] = useState<{ id: string; action: Action } | null>(null)
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${api}/affiliations?estado=${view}`)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setList(data.affiliations)
      setCounts(data.counts)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [api, view])

  useEffect(() => { void (async () => { await load() })() }, [load])

  async function decide(id: string, action: Action, why = '') {
    setSaving(true)
    try {
      const res = await fetch(`${api}/affiliations/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, reason: why }),
      })
      if (res.ok) addToast('success', DONE[action])
      else addToast('error', (await res.json().catch(() => null))?.error ?? 'Não conseguimos guardar. Tente de novo.')
      setAsking(null)
      await load()
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  const ask = (id: string, action: Action) => { setReason(''); setAsking({ id, action }) }

  return (
    <section className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden" aria-labelledby="affiliations-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="affiliations-title" className="font-semibold text-vn-text">Quem quer vender por si</h2>
          <p className="text-sm text-vn-muted mt-0.5">Só ganha comissão quem aprovar.</p>
        </div>
        <Segmented
          options={[
            { value: 'pendentes', label: 'À espera', count: counts.pendentes },
            { value: 'aprovados', label: 'Aprovados', count: counts.aprovados },
            { value: 'fechados', label: 'Recusados e suspensos', count: counts.fechados },
          ]}
          value={view}
          onChange={(v) => { setAsking(null); setState('loading'); setView(v) }}
        />
      </div>

      <PanelState state={state} onRetry={() => { setState('loading'); load() }} />

      {state === 'ready' && list.length === 0 && (
        <div className="p-10 text-center">
          <UserCheck className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
          <p className="text-vn-muted text-sm">{EMPTY[view]}</p>
        </div>
      )}

      {state === 'ready' && list.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {list.map(({ affiliate, ...a }) => (
            <li key={a.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-vn-text">{affiliate.customer.name}</p>
                  <p className="text-sm text-vn-muted break-words">{[affiliate.customer.phone, affiliate.customer.email].filter(Boolean).join(' · ')}</p>
                  <p className="text-sm text-vn-muted mt-1">
                    {a.status === 'pending'
                      ? `Pediu em ${day(a.createdAt)}. Cliente desde ${day(affiliate.customer.createdAt)}, com ${affiliate.customer.ordersCount} ${affiliate.customer.ordersCount === 1 ? 'encomenda' : 'encomendas'}.`
                      : `Código ${affiliate.code}. ${affiliate.totalClicks} cliques, ${affiliate.totalSales} ${affiliate.totalSales === 1 ? 'venda' : 'vendas'}, ${formatCurrency(Number(affiliate.totalEarned))} ganhos.`}
                  </p>
                  {a.message && <p className="text-sm text-vn-text mt-2 max-w-prose whitespace-pre-line">“{a.message}”</p>}
                  {a.reason && <p className="text-sm text-vn-muted mt-2">{a.status === 'suspended' ? 'Suspenso' : 'Recusado'}: {a.reason}</p>}
                </div>
                <div className="flex gap-2 ml-auto">
                  {a.status === 'pending' && <Button size="sm" variant="outline" disabled={saving} onClick={() => ask(a.id, 'recusar')}>Recusar</Button>}
                  {a.status === 'active' && <Button size="sm" variant="outline" disabled={saving} onClick={() => ask(a.id, 'suspender')}>Suspender</Button>}
                  {a.status !== 'active' && <Button size="sm" disabled={saving} onClick={() => decide(a.id, 'aprovar')}>Aprovar</Button>}
                </div>
              </div>

              {asking?.id === a.id && (
                <form
                  onSubmit={(e) => { e.preventDefault(); decide(a.id, asking.action, reason) }}
                  className="mt-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 space-y-3"
                >
                  <div>
                    <label htmlFor={`reason-${a.id}`} className="text-sm text-vn-text block mb-1">
                      Motivo. {affiliate.customer.name} vai recebê-lo na conta.
                    </label>
                    <Input id={`reason-${a.id}`} value={reason} maxLength={300} autoFocus onChange={(e) => setReason(e.target.value)} />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={saving || !reason.trim()}>{asking.action === 'recusar' ? 'Recusar pedido' : 'Suspender afiliado'}</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setAsking(null)}>Voltar</Button>
                  </div>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
