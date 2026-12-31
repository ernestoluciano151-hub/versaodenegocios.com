'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Clock, PauseCircle } from 'lucide-react'
import { DigitalPanel } from '@/components/courses/DigitalPanel'
import { AffiliationsPanel } from '@/components/stores/AffiliationsPanel'
import { CommissionsPanel } from '@/components/stores/CommissionsPanel'
import { PanelState } from '@/components/stores/PanelState'
import { Segmented } from '@/components/stores/Segmented'
import { useList } from '@/components/stores/useList'
import { ApplyForm } from './ApplyForm'
import { DetailsPanel } from './DetailsPanel'
import { MoneyPanel } from './MoneyPanel'
import { ProductsPanel } from './ProductsPanel'
import { SalesPanel } from './SalesPanel'
import { SummaryPanel } from './SummaryPanel'
import type { Category, StoreOverview, Tab } from './types'

const TABS: { value: Tab; label: string; whenSuspended?: boolean }[] = [
  { value: 'resumo', label: 'Resumo' },
  { value: 'produtos', label: 'Produtos' },
  { value: 'cursos', label: 'Cursos e infoprodutos' },
  { value: 'encomendas', label: 'Encomendas', whenSuspended: true },
  { value: 'afiliados', label: 'Afiliados' },
  { value: 'comissoes', label: 'Comissões' },
  { value: 'dinheiro', label: 'Dinheiro', whenSuspended: true },
  { value: 'dados', label: 'Dados' },
]

/** A loja do cliente: o pedido, a espera pela resposta e, depois de aprovada, o painel. */
export function StoreHome({ initialTab, editing, digital, categories }: { initialTab?: string; editing?: string; digital: boolean; categories: Category[] }) {
  const { data, state, reload, refresh } = useList<StoreOverview>('/api/conta/loja')
  const [chosen, setChosen] = useState(initialTab)

  if (state !== 'ready' || !data) return <div className="vn-card"><PanelState state={state === 'ready' ? 'error' : state} onRetry={reload} /></div>

  const { store, stats, feeRate } = data
  if (!store || store.status === 'rejected') return <ApplyForm store={store} digital={digital} feeRate={feeRate} onSent={refresh} />
  if (store.status === 'pending' || !stats) {
    return (
      <section className="vn-card p-8 sm:p-12 text-center">
        <Clock className="w-10 h-10 text-vn-accent mx-auto mb-4" aria-hidden />
        <h1 className="text-2xl font-bold text-vn-text">Recebemos o pedido da loja {store.name}</h1>
        <p className="text-vn-muted mt-2 max-w-prose mx-auto">Vamos ver os seus dados e respondemos por email e nas notificações da sua conta. Depois de aprovada, já pode pôr o que quer vender.</p>
      </section>
    )
  }

  const suspended = store.status === 'suspended'
  const counts: Partial<Record<Tab, number>> = { encomendas: stats.toPrepare, afiliados: stats.affiliates }
  // Quem só vende cursos não precisa do separador dos produtos com entrega
  const tabs = TABS.filter((t) => (!suspended || t.whenSuspended) && !(t.value === 'produtos' && store.onlyDigital))
  const tab = tabs.find((t) => t.value === chosen)?.value ?? tabs[0].value

  function open(next: Tab) {
    setChosen(next)
    // Fica no endereço, para voltar ao mesmo sítio ao actualizar a página
    window.history.replaceState(null, '', `/conta/loja?aba=${next}`)
    void refresh()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-vn-text break-words">{store.name}</h1>
          <p className="text-vn-muted text-sm mt-1">{store.onlyDigital ? 'Venda na VN Commerce. Nós recebemos o pagamento e damos o acesso ao cliente.' : 'Venda na VN Commerce. Nós recebemos o pagamento e entregamos ao cliente.'}</p>
        </div>
        {!suspended && <Link href={`/lojas/${store.slug}`} className="vn-btn-soft">Ver a minha loja</Link>}
      </div>

      {suspended && (
        <div role="status" className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-5 flex gap-3 text-sm text-vn-text">
          <PauseCircle className="w-5 h-5 text-vn-accent flex-shrink-0" aria-hidden />
          <p><strong>A loja está suspensa.</strong> Motivo: {store.reason} Os produtos estão fora da venda. Fale connosco para voltar a abrir.</p>
        </div>
      )}

      <Segmented options={tabs.map(({ value, label }) => ({ value, label, count: counts[value] }))} value={tab} onChange={open} />

      {tab === 'resumo' && <SummaryPanel store={store} stats={stats} feeRate={feeRate} onOpen={open} />}
      {tab === 'produtos' && <ProductsPanel categories={categories} feeRate={feeRate} editing={editing} />}
      {tab === 'cursos' && <DigitalPanel feeRate={feeRate} editing={editing} />}
      {tab === 'encomendas' && <SalesPanel digital={store.onlyDigital} onChanged={refresh} />}
      {tab === 'afiliados' && <AffiliationsPanel api="/api/conta/loja" />}
      {tab === 'comissoes' && <CommissionsPanel api="/api/conta/loja" productHref={(id) => `/conta/loja?aba=produtos&editar=${id}`} />}
      {tab === 'dinheiro' && <MoneyPanel store={store} awaiting={stats.awaitingAmount} onChanged={refresh} />}
      {tab === 'dados' && <DetailsPanel store={store} onSaved={refresh} />}
    </div>
  )
}
