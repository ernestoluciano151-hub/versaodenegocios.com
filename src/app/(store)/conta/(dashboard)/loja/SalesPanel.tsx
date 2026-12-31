'use client'

import { ShoppingBag } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { formatRate } from '@/lib/affiliate/commission'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Sale {
  id: string
  orderId: string
  gross: number | string
  feeRate: number | string
  fee: number | string
  affiliateAmount: number | string
  net: number | string
  items: { name: string; quantity: number; digital?: boolean }[]
  status: 'pending' | 'approved' | 'paid' | 'cancelled'
  preparedAt: string | null
  createdAt: string
  order: { status: string }
}

const onlyDigital = (s: Sale) => s.items.every((i) => i.digital)
const canPrepare = (s: Sale) => !onlyDigital(s) && s.status === 'pending' && !s.preparedAt && ['confirmed', 'processing'].includes(s.order.status)

function stage(s: Sale): string {
  if (s.status === 'cancelled') return 'Anulada'
  if (onlyDigital(s)) {
    if (s.status !== 'pending') return 'Paga. O valor já entrou no saldo.'
    return s.order.status === 'awaiting_confirmation' ? 'À espera do pagamento do cliente' : 'O valor entra no saldo quando a encomenda ficar entregue.'
  }
  if (s.status !== 'pending') return 'Entregue. O valor já entrou no saldo.'
  if (s.order.status === 'shipped') return 'A caminho do cliente'
  if (s.preparedAt) return 'Pronta. Vamos buscar.'
  return canPrepare(s) ? 'Já pode preparar' : 'Ainda por confirmar. Guarde os produtos, mas espere.'
}

export function SalesPanel({ digital, onChanged }: { digital: boolean; onChanged: () => Promise<void> }) {
  const { data, state, saving, send, reload } = useList<Sale[]>('/api/conta/loja/sales')
  const sales = data ?? []
  return (
    <section className="vn-card overflow-hidden" aria-labelledby="sales-title">
      <div className="p-4 sm:p-5 border-b border-vn-border">
        <h2 id="sales-title" className="font-semibold text-vn-text">Encomendas</h2>
        <p className="text-sm text-vn-muted mt-0.5">{digital ? 'O valor entra no saldo quando o pagamento do cliente é confirmado.' : 'Avise quando os produtos estiverem prontos e nós vamos buscá-los.'}</p>
      </div>
      <PanelState state={state} onRetry={reload} />
      {state === 'ready' && sales.length === 0 && (
        <div className="p-10 text-center">
          <ShoppingBag className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" aria-hidden />
          <p className="text-vn-muted text-sm">Ainda não tem encomendas. Avisamos por email quando houver.</p>
        </div>
      )}
      {state === 'ready' && sales.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {sales.map((s) => (
            <li key={s.id} className={`p-4 sm:p-5 flex flex-wrap items-start justify-between gap-4 ${s.status === 'cancelled' ? 'opacity-70' : ''}`}>
              <div className="min-w-0">
                <p className="text-sm text-vn-muted">#{s.orderId.slice(-8).toUpperCase()}, {formatDate(s.createdAt)}</p>
                <ul className="font-medium text-vn-text">{s.items.map((i, n) => <li key={n}>{i.digital ? i.name : `${i.quantity} x ${i.name}`}</li>)}</ul>
                <p className={`text-sm mt-1 ${canPrepare(s) ? 'font-semibold text-vn-accent' : 'text-vn-muted'}`}>{stage(s)}</p>
              </div>
              <div className="ml-auto text-right text-sm text-vn-muted">
                <p>Vendido por {formatCurrency(Number(s.gross))}</p>
                {s.status === 'cancelled' ? <p>Sem valor a receber</p> : (
                  <>
                    <p>Taxa de {formatRate(Number(s.feeRate))}: {formatCurrency(Number(s.fee))}</p>
                    {Number(s.affiliateAmount) > 0 && <p>Comissão do afiliado: {formatCurrency(Number(s.affiliateAmount))}</p>}
                    <p className="font-semibold text-vn-text">Recebe {formatCurrency(Number(s.net))}</p>
                  </>
                )}
                {canPrepare(s) && (
                  <Button size="sm" className="mt-3" disabled={saving} onClick={async () => { if (await send(`/api/conta/loja/sales/${s.id}`, {}, 'Obrigado. Vamos buscar os produtos.')) await onChanged() }}>Está pronta</Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
