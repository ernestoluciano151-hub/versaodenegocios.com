'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, RefreshCw, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { formatIban, payoutMethodLabel, type PayoutDetails } from '@/lib/affiliate/payout'
import { formatCurrency } from '@/lib/utils'

interface Payout {
  id: string
  amount: number | string
  method: string
  details: PayoutDetails | null
  status: 'pending' | 'approved' | 'paid' | 'rejected'
  notes: string | null
  processedAt: string | null
  processedBy: string | null
  createdAt: string
  affiliate: { code: string; balance: number | string; customer: { name: string; email: string; phone: string | null } }
}

type View = 'pendentes' | 'tratados'
type Action = 'pagar' | 'recusar'

const day = (value: string) => new Date(value).toLocaleDateString('pt-AO', { day: '2-digit', month: 'short', year: 'numeric' })

export function PayoutsPanel() {
  const { addToast } = useToast()
  const [view, setView] = useState<View>('pendentes')
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [waiting, setWaiting] = useState({ count: 0, amount: 0 })
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [open, setOpen] = useState<{ id: string; action: Action } | null>(null)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [copied, setCopied] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/affiliate-payouts?estado=${view}`)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setPayouts(data.payouts)
      setWaiting(data.waiting)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [view])

  useEffect(() => { void (async () => { await load() })() }, [load])

  function choose(id: string, action: Action) {
    setNotes('')
    setOpen({ id, action })
  }

  async function confirm() {
    if (!open) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/affiliate-payouts/${open.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: open.action, notes }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        addToast('error', data?.error ?? 'Não conseguimos guardar. Tente de novo.')
        if (res.status === 409) { setOpen(null); load() }
        return
      }
      addToast('success', open.action === 'pagar' ? 'Pagamento registado.' : 'Pedido recusado. O valor voltou ao saldo.')
      setOpen(null)
      load()
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  async function copy(iban: string) {
    await navigator.clipboard.writeText(iban).catch(() => {})
    setCopied(iban)
    setTimeout(() => setCopied(''), 2000)
  }

  return (
    <section className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden" aria-labelledby="payouts-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="payouts-title" className="font-semibold text-vn-text">Pedidos de pagamento</h2>
          <p className="text-sm text-vn-muted mt-0.5">
            {waiting.count === 0
              ? 'Ninguém está à espera de pagamento.'
              : `${waiting.count} por tratar, no total de ${formatCurrency(waiting.amount)}.`}
          </p>
        </div>
        <div className="flex gap-1 bg-vn-hover rounded-full p-1">
          {(['pendentes', 'tratados'] as const).map((v) => (
            <button
              key={v}
              onClick={() => { if (v !== view) { setOpen(null); setState('loading'); setView(v) } }}
              aria-pressed={view === v}
              className={`px-4 py-1.5 text-sm font-medium rounded-full ${view === v ? 'bg-vn-solid text-vn-text shadow-sm' : 'text-vn-muted hover:text-vn-text'}`}
            >
              {v === 'pendentes' ? 'Por tratar' : 'Tratados'}
            </button>
          ))}
        </div>
      </div>

      {state === 'loading' && <div className="p-10 text-center"><RefreshCw className="w-5 h-5 text-vn-accent animate-spin mx-auto" /></div>}

      {state === 'error' && (
        <div className="p-10 text-center">
          <p className="text-vn-muted text-sm mb-3">Não conseguimos carregar os pedidos.</p>
          <Button variant="outline" size="sm" onClick={() => { setState('loading'); load() }}>Tentar de novo</Button>
        </div>
      )}

      {state === 'ready' && payouts.length === 0 && (
        <div className="p-10 text-center">
          <Wallet className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
          <p className="text-vn-muted text-sm">{view === 'pendentes' ? 'Quando um afiliado pedir para receber, aparece aqui.' : 'Ainda não há pedidos tratados.'}</p>
        </div>
      )}

      {state === 'ready' && payouts.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {payouts.map((p) => {
            const closed = p.status === 'paid' || p.status === 'rejected'
            const active = open?.id === p.id ? open.action : null
            return (
              <li key={p.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-vn-text">{p.affiliate.customer.name}</p>
                    <p className="text-sm text-vn-muted break-words">
                      {[p.affiliate.customer.phone, p.affiliate.customer.email].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-sm text-vn-muted mt-2">{payoutMethodLabel(p.method)}, pedido em {day(p.createdAt)}</p>
                    {p.details?.iban && (
                      <div className="mt-1 text-sm text-vn-text">
                        <button onClick={() => copy(p.details!.iban!)} className="inline-flex items-center gap-2 font-mono text-left hover:text-vn-accent" title="Copiar IBAN">
                          {formatIban(p.details.iban)}
                          {copied === p.details.iban ? <Check className="w-4 h-4 text-green-700 dark:text-green-300" /> : <Copy className="w-4 h-4 text-vn-muted" />}
                        </button>
                        <p className="text-vn-muted">Titular: {p.details.holder}</p>
                      </div>
                    )}
                  </div>
                  <div className="text-right ml-auto">
                    <p className="text-xl font-bold text-vn-text">{formatCurrency(Number(p.amount))}</p>
                    {closed ? (
                      <p className={`text-sm font-medium ${p.status === 'paid' ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                        {p.status === 'paid' ? 'Pago' : 'Recusado'}{p.processedAt ? ` em ${day(p.processedAt)}` : ''}
                      </p>
                    ) : (
                      <div className="flex gap-2 mt-2">
                        <Button size="sm" variant="outline" onClick={() => choose(p.id, 'recusar')}>Recusar</Button>
                        <Button size="sm" onClick={() => choose(p.id, 'pagar')}>Já paguei</Button>
                      </div>
                    )}
                  </div>
                </div>

                {closed && (p.notes || p.processedBy) && (
                  <p className="text-sm text-vn-muted mt-2">{[p.processedBy && `Tratado por ${p.processedBy}`, p.notes].filter(Boolean).join('. ')}</p>
                )}

                {active && (
                  <form
                    onSubmit={(e) => { e.preventDefault(); confirm() }}
                    className="mt-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 space-y-3"
                  >
                    <p className="text-sm text-vn-text">
                      {active === 'pagar'
                        ? <>Confirma que já entregou <strong>{formatCurrency(Number(p.amount))}</strong> a {p.affiliate.customer.name}? A loja só regista, não faz a transferência.</>
                        : <>O valor volta ao saldo de {p.affiliate.customer.name}, que recebe o motivo na conta.</>}
                    </p>
                    <div>
                      <label htmlFor={`note-${p.id}`} className="text-sm text-vn-muted block mb-1">
                        {active === 'pagar' ? 'Número da transferência (opcional)' : 'Motivo'}
                      </label>
                      <Input id={`note-${p.id}`} value={notes} maxLength={300} autoFocus onChange={(e) => setNotes(e.target.value)} />
                    </div>
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={saving || (active === 'recusar' && !notes.trim())}>
                        {active === 'pagar' ? 'Confirmar pagamento' : 'Recusar pedido'}
                      </Button>
                      <Button type="button" size="sm" variant="outline" onClick={() => setOpen(null)}>Voltar</Button>
                    </div>
                  </form>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
