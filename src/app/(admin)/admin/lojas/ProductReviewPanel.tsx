'use client'

import { useState } from 'react'
import Image from 'next/image'
import { PackageCheck } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { ReasonForm } from '@/components/stores/ReasonForm'
import { Segmented } from '@/components/stores/Segmented'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { accessLabel, isDigital, productHref, SECTION, type DigitalKind } from '@/lib/courses/rules'
import { formatCurrency } from '@/lib/utils'

interface Product {
  id: string
  slug: string
  name: string
  kind: 'physical' | DigitalKind
  digital: { topic: string; level: string | null; accessDays: number | null; outcomes: string[] } | null
  brand: string
  description: string
  condition: string
  warranty: string | null
  images: string[]
  stock: number
  price: number | string
  salePrice: number | string | null
  active: boolean
  paused: boolean
  reviewReason: string | null
  updatedAt: string
  category: { name: string }
  store: { name: string; status: string } | null
}

type View = 'pendentes' | 'aprovados' | 'recusados'

const EMPTY: Record<View, string> = {
  pendentes: 'Não há produtos por rever.',
  aprovados: 'Ainda não aprovou nenhum produto.',
  recusados: 'Não recusou nenhum produto.',
}

/** O que os lojistas querem vender: vê-se tudo o que o cliente vai ver antes de aprovar. */
export function ProductReviewPanel() {
  const [view, setView] = useState<View>('pendentes')
  const { data, state, saving, send, reload, setLoading } = useList<{ products: Product[]; counts: Record<View, number> }>(`/api/admin/store-products?estado=${view}`)
  const [refusing, setRefusing] = useState('')

  async function decide(p: Product, action: 'aprovar' | 'recusar', reason = '') {
    if (await send(`/api/admin/store-products/${p.id}`, { action, reason, updatedAt: p.updatedAt }, action === 'aprovar' ? 'Produto aprovado.' : 'Produto devolvido ao lojista.')) setRefusing('')
  }

  const products = data?.products ?? []
  return (
    <section className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden" aria-labelledby="review-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="review-title" className="font-semibold text-vn-text">Produtos das lojas</h2>
          <p className="text-sm text-vn-muted mt-0.5">Veja as fotografias e o texto antes de aprovar.</p>
        </div>
        <Segmented
          options={[
            { value: 'pendentes', label: 'Por rever', count: data?.counts.pendentes },
            { value: 'aprovados', label: 'Aprovados', count: data?.counts.aprovados },
            { value: 'recusados', label: 'Recusados', count: data?.counts.recusados },
          ]}
          value={view}
          onChange={(v) => { setRefusing(''); setLoading(); setView(v) }}
        />
      </div>

      <PanelState state={state} onRetry={reload} />
      {state === 'ready' && products.length === 0 && (
        <div className="p-10 text-center">
          <PackageCheck className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
          <p className="text-vn-muted text-sm">{EMPTY[view]}</p>
        </div>
      )}

      {state === 'ready' && products.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {products.map((p) => (
            <li key={p.id} className="p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1 basis-80">
                  <p className="text-sm text-vn-muted">{p.store?.name}</p>
                  <p className="font-medium text-vn-text">{p.name}</p>
                  <p className="text-sm text-vn-text mt-0.5">
                    <strong>{formatCurrency(Number(p.salePrice ?? p.price))}</strong>
                    {p.salePrice !== null && <span className="text-vn-muted line-through ml-2">{formatCurrency(Number(p.price))}</span>}
                  </p>
                  <p className="text-sm text-vn-muted mt-0.5">{isDigital(p.kind) ? [SECTION[p.kind].item, p.brand, p.digital?.topic, p.digital?.level, `acesso: ${accessLabel(p.digital?.accessDays ?? null).toLowerCase()}`].filter(Boolean).join(' · ') : [p.brand, p.category.name, p.condition, `${p.stock} em stock`, p.warranty && `garantia: ${p.warranty}`].filter(Boolean).join(' · ')}</p>
                  <ul className="flex flex-wrap gap-2 mt-3">
                    {p.images.map((url) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="block relative w-20 h-20 rounded-2xl bg-white border border-vn-border overflow-hidden" title="Ver em grande">
                          <Image src={url} alt={`Fotografia de ${p.name}`} fill sizes="80px" className="object-contain p-1" />
                        </a>
                      </li>
                    ))}
                  </ul>
                  <p className="text-sm text-vn-text mt-3 max-w-prose whitespace-pre-line break-words">{p.description}</p>
                  {!!p.digital?.outcomes.length && <ul className="list-disc pl-5 mt-2 text-sm text-vn-text">{p.digital.outcomes.map((o) => <li key={o}>{o}</li>)}</ul>}
                  {p.reviewReason && <p className="text-sm text-vn-muted mt-2">Recusado: {p.reviewReason}</p>}
                  {view === 'aprovados' && !p.active && <p className="text-sm text-vn-muted mt-2">{p.paused ? 'O lojista tirou-o da venda por agora.' : 'Fora da venda, porque a loja está fechada.'}</p>}
                </div>
                <div className="flex flex-wrap gap-2 ml-auto">
                  {isDigital(p.kind) && <a href={`/membros/${p.slug}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center h-8 px-3 text-xs font-semibold rounded-full bg-vn-hover text-vn-text">Ver o conteúdo</a>}
                  {view === 'aprovados' && p.active && <a href={productHref(p.kind, p.slug)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center h-8 px-3 text-xs font-semibold rounded-full bg-vn-hover text-vn-text">Ver na loja</a>}
                  {view !== 'recusados' && <Button size="sm" variant="outline" disabled={saving} onClick={() => setRefusing(p.id)}>{view === 'aprovados' ? 'Tirar da venda' : 'Recusar'}</Button>}
                  {view !== 'aprovados' && <Button size="sm" disabled={saving} onClick={() => decide(p, 'aprovar')}>Aprovar</Button>}
                </div>
              </div>
              {refusing === p.id && (
                <ReasonForm
                  id={p.id} saving={saving} onCancel={() => setRefusing('')} label="Motivo. O lojista recebe-o para poder corrigir."
                  button={view === 'aprovados' ? 'Tirar da venda' : 'Recusar produto'} onSubmit={(reason) => decide(p, 'recusar', reason)}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
