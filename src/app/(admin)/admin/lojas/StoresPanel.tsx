'use client'

import { useEffect, useState } from 'react'
import { Store as StoreIcon } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { ReasonForm } from '@/components/stores/ReasonForm'
import { Segmented } from '@/components/stores/Segmented'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatRate } from '@/lib/affiliate/commission'
import { formatCurrency } from '@/lib/utils'

interface Store {
  id: string
  slug: string
  name: string
  description: string | null
  phone: string | null
  nif: string | null
  address: string | null
  status: 'pending' | 'active' | 'rejected' | 'suspended'
  reason: string | null
  feeRate: number | string
  balance: number | string
  pendingBalance: number | string
  termsAcceptedAt: string | null
  owner: { name: string; email: string; createdAt: string; ordersCount: number } | null
  _count: { products: number; sales: number }
}

type View = 'pendentes' | 'abertas' | 'fechadas'
type Asking = { id: string; what: 'recusar' | 'suspender' | 'taxa' }

const EMPTY: Record<View, string> = {
  pendentes: 'Não há pedidos de loja à espera de resposta.',
  abertas: 'Ainda não há lojas parceiras abertas.',
  fechadas: 'Nenhuma loja foi recusada nem suspensa.',
}

const day = (value: string | null) => (value ? new Date(value).toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' }) : '')

export function StoresPanel({ onWaiting }: { onWaiting: (waiting: { produtos: number; pagamentos: number }) => void }) {
  const [view, setView] = useState<View>('pendentes')
  const { data, state, saving, send, reload, setLoading } = useList<{ stores: Store[]; counts: Record<View, number>; waiting: { produtos: number; pagamentos: number } }>(`/api/admin/stores?estado=${view}`)
  const [asking, setAsking] = useState<Asking | null>(null)
  const [fee, setFee] = useState('')

  useEffect(() => { if (data) onWaiting(data.waiting) }, [data, onWaiting])

  async function decide(id: string, body: Record<string, unknown>, done: string) {
    if (await send(`/api/admin/stores/${id}`, body, done)) setAsking(null)
  }

  const stores = data?.stores ?? []
  return (
    <section className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden" aria-labelledby="stores-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="stores-title" className="font-semibold text-vn-text">Lojas</h2>
          <p className="text-sm text-vn-muted mt-0.5">Só vende quem aprovar.</p>
        </div>
        <Segmented
          options={[
            { value: 'pendentes', label: 'À espera', count: data?.counts.pendentes },
            { value: 'abertas', label: 'Abertas', count: data?.counts.abertas },
            { value: 'fechadas', label: 'Recusadas e suspensas', count: data?.counts.fechadas },
          ]}
          value={view}
          onChange={(v) => { setAsking(null); setLoading(); setView(v) }}
        />
      </div>

      <PanelState state={state} onRetry={reload} />
      {state === 'ready' && stores.length === 0 && (
        <div className="p-10 text-center">
          <StoreIcon className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
          <p className="text-vn-muted text-sm">{EMPTY[view]}</p>
        </div>
      )}

      {state === 'ready' && stores.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {stores.map((s) => (
            <li key={s.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 max-w-2xl">
                  <p className="font-medium text-vn-text">{s.name}</p>
                  {s.description && <p className="text-sm text-vn-text mt-0.5">{s.description}</p>}
                  <dl className="mt-2 text-sm text-vn-muted space-y-0.5 break-words">
                    {s.owner && <div>Responsável: {[s.owner.name, s.phone, s.owner.email].filter(Boolean).join(' · ')}</div>}
                    <div>NIF {s.nif}. {s.address ? `Recolha em ${s.address}` : 'Só vende cursos e infoprodutos'}</div>
                    {s.status === 'pending'
                      ? <div>Pediu em {day(s.termsAcceptedAt)} e aceitou as condições.</div>
                      : <div>{s._count.products} à venda, {s._count.sales === 1 ? '1 encomenda entregue' : `${s._count.sales} encomendas entregues`}, saldo de {formatCurrency(Number(s.balance))}{Number(s.pendingBalance) > 0 ? ` e ${formatCurrency(Number(s.pendingBalance))} por pagar` : ''}.</div>}
                  </dl>
                  {s.reason && <p className="text-sm text-vn-muted mt-2">{s.status === 'suspended' ? 'Suspensa' : 'Recusada'}: {s.reason}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2 ml-auto">
                  <Button size="sm" variant="secondary" disabled={saving} onClick={() => { setFee(String(Number(s.feeRate)).replace('.', ',')); setAsking({ id: s.id, what: 'taxa' }) }}>Taxa {formatRate(Number(s.feeRate))}</Button>
                  {s.status === 'pending' && <Button size="sm" variant="outline" disabled={saving} onClick={() => setAsking({ id: s.id, what: 'recusar' })}>Recusar</Button>}
                  {s.status === 'active' && <Button size="sm" variant="outline" disabled={saving} onClick={() => setAsking({ id: s.id, what: 'suspender' })}>Suspender</Button>}
                  {s.status !== 'active' && <Button size="sm" disabled={saving} onClick={() => decide(s.id, { action: 'aprovar' }, 'Loja aberta.')}>{s.status === 'suspended' ? 'Voltar a abrir' : 'Aprovar'}</Button>}
                </div>
              </div>

              {asking?.id === s.id && asking.what === 'taxa' && (
                <form
                  onSubmit={(e) => { e.preventDefault(); decide(s.id, { action: 'taxa', feeRate: Number(fee.replace(',', '.')) }, 'Taxa guardada.') }}
                  className="mt-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 space-y-3"
                >
                  <div>
                    <label htmlFor={`fee-${s.id}`} className="text-sm text-vn-text block mb-1">Parte de cada venda que fica para a VN Commerce (%). Só conta para encomendas novas.</label>
                    <Input id={`fee-${s.id}`} inputMode="decimal" className="max-w-32" value={fee} autoFocus onChange={(e) => setFee(e.target.value)} />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={saving || !fee.trim() || Number.isNaN(Number(fee.replace(',', '.')))}>Guardar taxa</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setAsking(null)}>Voltar</Button>
                  </div>
                </form>
              )}
              {asking?.id === s.id && asking.what !== 'taxa' && (
                <ReasonForm
                  id={s.id} saving={saving} onCancel={() => setAsking(null)}
                  label={asking.what === 'recusar' ? 'Motivo. O lojista recebe-o e pode corrigir o pedido.' : 'Motivo. Os produtos saem já da venda e o lojista recebe o motivo.'}
                  button={asking.what === 'recusar' ? 'Recusar pedido' : 'Suspender loja'}
                  onSubmit={(reason) => decide(s.id, { action: asking.what, reason }, asking.what === 'recusar' ? 'Pedido recusado.' : 'Loja suspensa.')}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
