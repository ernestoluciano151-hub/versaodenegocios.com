'use client'

import { formatRate } from '@/lib/affiliate/commission'
import { formatCurrency } from '@/lib/utils'
import type { MyStore, StoreOverview, Tab } from './types'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function SummaryPanel({ store, stats, feeRate, onOpen }: { store: MyStore; stats: NonNullable<StoreOverview['stats']>; feeRate: number; onOpen: (tab: Tab) => void }) {
  const todo: { tab: Tab; text: string }[] = [
    ...(stats.toPrepare > 0 ? [{ tab: 'encomendas' as const, text: `${plural(stats.toPrepare, 'encomenda', 'encomendas')} por preparar` }] : []),
    ...(stats.affiliates > 0 ? [{ tab: 'afiliados' as const, text: `${plural(stats.affiliates, 'afiliado', 'afiliados')} à espera de resposta` }] : []),
    ...(stats.onSale + stats.inReview === 0 ? [store.onlyDigital ? { tab: 'cursos' as const, text: 'Crie o seu primeiro curso ou infoproduto' } : { tab: 'produtos' as const, text: 'Ponha o seu primeiro produto' }] : []),
    ...(!store.logo ? [{ tab: 'dados' as const, text: 'Ponha o logótipo da loja' }] : []),
  ]
  const figures = [
    { label: 'Saldo que pode receber', value: formatCurrency(Number(store.balance)) },
    { label: store.onlyDigital ? 'De vendas por pagar' : 'De encomendas por entregar', value: formatCurrency(stats.awaitingAmount) },
    { label: store.onlyDigital ? 'Vendas pagas' : 'Encomendas entregues', value: String(stats.sales) },
    { label: 'Produtos à venda', value: String(stats.onSale), note: stats.inReview > 0 ? `Mais ${stats.inReview} em revisão` : '' },
  ]
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {figures.map((f) => (
          <div key={f.label} className="vn-card p-4 sm:p-5 min-w-0">
            <dt className="text-sm text-vn-muted">{f.label}</dt>
            <dd className="text-lg sm:text-xl font-bold text-vn-text mt-1 break-words">{f.value}</dd>
            {f.note && <dd className="text-sm text-vn-muted mt-0.5">{f.note}</dd>}
          </div>
        ))}
      </dl>
      <section className="vn-card p-5 sm:p-6" aria-labelledby="todo-title">
        <h2 id="todo-title" className="font-semibold text-vn-text">Por fazer</h2>
        {todo.length === 0
          ? <p className="text-sm text-vn-muted mt-2">Está tudo em dia.</p>
          : (
            <ul className="mt-2 divide-y divide-vn-border">
              {todo.map((t) => (
                <li key={t.text} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-vn-text">{t.text}</span>
                  <button type="button" onClick={() => onOpen(t.tab)} className="font-semibold text-vn-accent hover:underline">Abrir</button>
                </li>
              ))}
            </ul>
          )}
      </section>
      <p className="text-sm text-vn-muted">A taxa da VN Commerce nesta loja é de {formatRate(feeRate)} por venda.</p>
    </div>
  )
}
