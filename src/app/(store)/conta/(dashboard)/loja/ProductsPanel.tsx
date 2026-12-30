'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Package, Plus } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { formatCurrency } from '@/lib/utils'
import { ProductForm } from './ProductForm'
import type { StoreProductInput } from '@/lib/stores/products'
import type { Category } from './types'

export interface StoreProduct extends StoreProductInput {
  id: string
  slug: string
  reviewStatus: 'pending' | 'approved' | 'rejected' | null
  reviewReason: string | null
  paused: boolean
}

function status(p: StoreProduct): { text: string; style: string } {
  if (p.reviewStatus === 'rejected') return { text: 'Precisa de correcção', style: 'bg-red-500/10 text-red-700 dark:text-red-300' }
  if (p.reviewStatus === 'pending') return { text: 'Em revisão', style: 'bg-orange-500/15 text-vn-accent' }
  if (p.paused) return { text: 'Em pausa', style: 'bg-vn-hover text-vn-muted' }
  if (p.stock === 0) return { text: 'Esgotado', style: 'bg-vn-hover text-vn-muted' }
  return { text: 'À venda', style: 'bg-green-500/10 text-green-700 dark:text-green-300' }
}

export function ProductsPanel({ categories, feeRate, editing }: { categories: Category[]; feeRate: number; editing?: string }) {
  const { data, state, saving, send, reload } = useList<StoreProduct[]>('/api/conta/loja/products')
  // '' = lista, 'novo' = produto novo, senão o id do que está aberto
  const [open, setOpen] = useState(editing ?? '')
  const [removing, setRemoving] = useState('')
  const products = data ?? []
  const current = products.find((p) => p.id === open)

  async function save(product: StoreProductInput): Promise<boolean> {
    const saved = current
      ? await send(`/api/conta/loja/products/${current.id}`, product, 'Produto guardado.')
      : await send('/api/conta/loja/products', product, 'Produto enviado. Avisamos quando for aprovado.', 'POST')
    if (saved) setOpen('')
    return saved
  }

  if (state === 'ready' && (open === 'novo' || current)) {
    return <ProductForm key={open} product={current} categories={categories} feeRate={feeRate} saving={saving} onSave={save} onCancel={() => setOpen('')} />
  }

  return (
    <section className="vn-card overflow-hidden" aria-labelledby="products-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="products-title" className="font-semibold text-vn-text">Produtos</h2>
          <p className="text-sm text-vn-muted mt-0.5">Preço e stock mudam logo. Nome, texto e fotografias passam por revisão.</p>
        </div>
        <Button onClick={() => setOpen('novo')} disabled={state !== 'ready'}><Plus className="w-4 h-4 mr-1.5" aria-hidden />Novo produto</Button>
      </div>
      <PanelState state={state} onRetry={reload} />
      {state === 'ready' && products.length === 0 && (
        <div className="p-10 text-center">
          <Package className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" aria-hidden />
          <p className="text-vn-muted text-sm">Ainda não tem produtos. Comece pelo que vende mais.</p>
        </div>
      )}
      {state === 'ready' && products.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {products.map((p) => {
            const s = status(p)
            return (
              <li key={p.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap sm:flex-nowrap items-start gap-4">
                  <span className="relative w-16 h-16 rounded-2xl bg-white border border-vn-border overflow-hidden flex-shrink-0">
                    {p.images[0] && <Image src={p.images[0]} alt="" fill sizes="64px" className="object-contain p-1" />}
                  </span>
                  <div className="min-w-0 flex-1 basis-[calc(100%-5rem)] sm:basis-0">
                    <p className="font-medium text-vn-text break-words">{p.name}</p>
                    <p className="text-sm text-vn-muted mt-0.5">{formatCurrency(p.salePrice ?? p.price)} · {p.stock} em stock</p>
                    <span className={`inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-semibold ${s.style}`}>{s.text}</span>
                    {p.reviewStatus === 'rejected' && <p className="text-sm text-vn-text mt-2">Motivo: {p.reviewReason}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2 sm:flex-nowrap sm:flex-shrink-0">
                    <Button size="sm" variant="secondary" onClick={() => setOpen(p.id)}>Editar</Button>
                    {p.reviewStatus === 'approved' && (
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => send(`/api/conta/loja/products/${p.id}`, { paused: !p.paused }, p.paused ? 'Produto de volta à venda.' : 'Produto em pausa.')}>
                        {p.paused ? 'Voltar a vender' : 'Pausar'}
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => setRemoving(p.id)}>Apagar</Button>
                  </div>
                </div>
                {removing === p.id && (
                  <div className="mt-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 flex flex-wrap items-center gap-2 text-sm text-vn-text">
                    <p className="mr-auto">Apagar {p.name}? Sai da loja e não volta. As encomendas já feitas continuam.</p>
                    <Button size="sm" disabled={saving} onClick={async () => { if (await send(`/api/conta/loja/products/${p.id}`, {}, 'Produto apagado.', 'DELETE')) setRemoving('') }}>Apagar</Button>
                    <Button size="sm" variant="outline" onClick={() => setRemoving('')}>Voltar</Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
