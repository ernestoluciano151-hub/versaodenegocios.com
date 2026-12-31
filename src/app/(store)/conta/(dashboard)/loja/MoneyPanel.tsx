'use client'

import { useState } from 'react'
import { PanelState } from '@/components/stores/PanelState'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { PAYOUT_METHODS, payoutMethodLabel, readPayout } from '@/lib/affiliate/payout'
import { parseMoney } from '@/lib/money'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Field } from '@/components/stores/Field'
import type { MyStore } from './types'

interface Payout {
  id: string
  amount: number | string
  method: string
  status: 'pending' | 'approved' | 'paid' | 'rejected'
  notes: string | null
  createdAt: string
  processedAt: string | null
}

const STATUS: Record<Payout['status'], string> = { pending: 'À espera', approved: 'À espera', paid: 'Pago', rejected: 'Não aceite' }

/** Saldo, pedidos de pagamento e o que já foi pago. */
export function MoneyPanel({ store, awaiting, onChanged }: { store: MyStore; awaiting: number; onChanged: () => Promise<void> }) {
  const { data, state, saving, send, reload } = useList<Payout[]>('/api/conta/loja/payouts')
  const [asking, setAsking] = useState(false)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('bank_transfer')
  const [iban, setIban] = useState(store.paymentDetails?.iban ?? '')
  const [holder, setHolder] = useState(store.paymentDetails?.holder ?? '')
  const [error, setError] = useState('')
  const balance = Number(store.balance)
  const canAsk = store.status === 'active' && balance > 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const body = { amount: parseMoney(amount), method, details: { iban, holder } }
    const checked = readPayout(body)
    const problem = 'error' in checked ? checked.error : checked.amount > balance ? 'Pediu mais do que o saldo disponível.' : ''
    setError(problem)
    if (problem) return
    if (await send('/api/conta/loja/payouts', body, 'Pedido enviado.', 'POST')) { setAsking(false); setAmount('') }
    await onChanged()
  }

  return (
    <div className="space-y-5">
      <section className="vn-card p-5 sm:p-7" aria-labelledby="balance-title">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="balance-title" className="text-sm text-vn-muted">Saldo que pode receber</h2>
            <p className={`text-3xl font-extrabold mt-1 ${balance < 0 ? 'text-red-700 dark:text-red-300' : 'text-vn-text'}`}>{formatCurrency(balance)}</p>
            {balance < 0 && <p className="text-sm text-vn-muted mt-1">Houve uma devolução depois de já ter recebido. Acerta-se com as próximas vendas.</p>}
          </div>
          {!asking && <Button disabled={!canAsk} onClick={() => { setAmount(String(balance).replace('.', ',')); setAsking(true) }}>Pedir pagamento</Button>}
        </div>
        <dl className="mt-5 pt-5 border-t border-vn-border grid sm:grid-cols-3 gap-3 text-sm">
          <div><dt className="text-vn-muted">De encomendas por entregar</dt><dd className="font-semibold text-vn-text">{formatCurrency(awaiting)}</dd></div>
          <div><dt className="text-vn-muted">Pedido e ainda por pagar</dt><dd className="font-semibold text-vn-text">{formatCurrency(Number(store.pendingBalance))}</dd></div>
          <div><dt className="text-vn-muted">Já recebido</dt><dd className="font-semibold text-vn-text">{formatCurrency(Number(store.totalPaid))}</dd></div>
        </dl>
        {asking && (
          <form onSubmit={submit} noValidate className="mt-5 pt-5 border-t border-vn-border grid sm:grid-cols-2 gap-4">
            <Field id="payout-amount" label="Quanto quer receber (Kz)"><Input id="payout-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
            <Field id="payout-method" label="Como quer receber">
              <select id="payout-method" value={method} onChange={(e) => setMethod(e.target.value)} className="vn-input w-full">
                {Object.entries(PAYOUT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            {method === 'bank_transfer' && (
              <>
                <Field id="payout-iban" label="IBAN"><Input id="payout-iban" autoComplete="off" value={iban} placeholder="AO06 0000 0000 0000 0000 0000 0" onChange={(e) => setIban(e.target.value)} /></Field>
                <Field id="payout-holder" label="Nome do titular"><Input id="payout-holder" value={holder} maxLength={120} onChange={(e) => setHolder(e.target.value)} /></Field>
              </>
            )}
            {error && <p role="alert" className="sm:col-span-2 text-sm text-red-700 dark:text-red-300">{error}</p>}
            <div className="sm:col-span-2 flex flex-wrap gap-2">
              <Button type="submit" loading={saving}>Enviar pedido</Button>
              <Button type="button" variant="outline" onClick={() => { setAsking(false); setError('') }}>Voltar</Button>
            </div>
          </form>
        )}
      </section>
      <section className="vn-card overflow-hidden" aria-labelledby="payouts-title">
        <h2 id="payouts-title" className="p-4 sm:p-5 border-b border-vn-border font-semibold text-vn-text">Pagamentos</h2>
        <PanelState state={state} onRetry={reload} />
        {state === 'ready' && !data?.length && <p className="p-8 text-center text-sm text-vn-muted">Ainda não pediu nenhum pagamento.</p>}
        {state === 'ready' && !!data?.length && (
          <ul className="divide-y divide-vn-border">
            {data.map((p) => (
              <li key={p.id} className="p-4 sm:p-5 flex flex-wrap items-start justify-between gap-3 text-sm">
                <div>
                  <p className="font-semibold text-vn-text">{formatCurrency(Number(p.amount))}</p>
                  <p className="text-vn-muted">{payoutMethodLabel(p.method)}, pedido em {formatDate(p.createdAt)}</p>
                  {p.notes && <p className="text-vn-muted mt-1">{p.status === 'rejected' ? 'Motivo: ' : 'Nota: '}{p.notes}</p>}
                </div>
                <p className={p.status === 'paid' ? 'font-semibold text-green-700 dark:text-green-300' : 'text-vn-muted'}>{STATUS[p.status]}{p.status === 'paid' && p.processedAt ? ` em ${formatDate(p.processedAt)}` : ''}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
