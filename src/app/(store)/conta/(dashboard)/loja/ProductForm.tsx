'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatRate } from '@/lib/affiliate/commission'
import { parseMoney } from '@/lib/money'
import { CONDITIONS, contentChanged, MAX_IMAGES, productError, type StoreProductInput } from '@/lib/stores/products'
import { formatCurrency } from '@/lib/utils'
import { Field } from '@/components/stores/Field'
import { ImagePicker } from '@/components/stores/ImagePicker'
import type { StoreProduct } from './ProductsPanel'
import type { Category } from './types'

interface Props {
  product?: StoreProduct
  categories: Category[]
  feeRate: number
  saving: boolean
  onSave: (product: StoreProductInput) => Promise<boolean>
  onCancel: () => void
}

const written = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value).replace('.', ','))
const optionalMoney = (value: string) => (value.trim() ? parseMoney(value) : null)
const SELECT = 'vn-input w-full'

/** Produto novo ou alteração. As regras são as mesmas do servidor. */
export function ProductForm({ product, categories, feeRate, saving, onSave, onCancel }: Props) {
  const [form, setForm] = useState({
    name: product?.name ?? '', brand: product?.brand ?? '', description: product?.description ?? '', categoryId: product?.categoryId ?? '',
    condition: product?.condition ?? 'Novo', warranty: product?.warranty ?? '',
    price: written(product?.price), salePrice: written(product?.salePrice), purchasePrice: written(product?.purchasePrice), stock: written(product?.stock),
  })
  const [images, setImages] = useState(product?.images ?? [])
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  const value: StoreProductInput = {
    name: form.name.trim().replace(/\s+/g, ' '), brand: form.brand.trim(), description: form.description.trim(), categoryId: form.categoryId,
    condition: form.condition, warranty: form.warranty.trim(), images,
    price: parseMoney(form.price), salePrice: optionalMoney(form.salePrice), purchasePrice: optionalMoney(form.purchasePrice),
    stock: /^\d+$/.test(form.stock.trim()) ? Number(form.stock) : NaN,
  }
  const sells = value.salePrice ?? value.price
  const review = product?.reviewStatus === 'approved' && contentChanged(product, value)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = productError(value)
    setError(problem)
    if (!problem) await onSave(value)
  }

  return (
    <form onSubmit={submit} noValidate className="vn-card p-5 sm:p-7 space-y-6">
      <h2 className="text-lg font-bold text-vn-text">{product ? 'Editar produto' : 'Novo produto'}</h2>
      <fieldset>
        <legend className="text-sm font-medium text-vn-text mb-2">Fotografias, até {MAX_IMAGES}</legend>
        <ImagePicker id="product-images" images={images} max={MAX_IMAGES} onChange={setImages} onError={setError} />
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2"><Field id="product-name" label="Nome do produto"><Input id="product-name" value={form.name} maxLength={150} onChange={set('name')} /></Field></div>
        <Field id="product-brand" label="Marca"><Input id="product-brand" value={form.brand} maxLength={60} onChange={set('brand')} /></Field>
        <Field id="product-category" label="Categoria">
          <select id="product-category" value={form.categoryId} onChange={set('categoryId')} className={SELECT}>
            <option value="">Escolha</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field id="product-condition" label="Estado">
          <select id="product-condition" value={form.condition} onChange={set('condition')} className={SELECT}>
            {CONDITIONS.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field id="product-warranty" label="Garantia (se tiver)"><Input id="product-warranty" value={form.warranty} maxLength={60} placeholder="Por exemplo: 30 dias" onChange={set('warranty')} /></Field>
        <div className="sm:col-span-2">
          <Field id="product-description" label="Descrição" hint="Diga o que é, para que serve e o que vem na caixa."><Textarea id="product-description" value={form.description} maxLength={5000} className="min-h-36" onChange={set('description')} /></Field>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4 pt-5 border-t border-vn-border">
        <Field id="product-price" label="Preço de venda (Kz)"><Input id="product-price" inputMode="decimal" value={form.price} onChange={set('price')} /></Field>
        <Field id="product-sale" label="Preço de promoção (se tiver)"><Input id="product-sale" inputMode="decimal" value={form.salePrice} onChange={set('salePrice')} /></Field>
        <Field id="product-cost" label="Preço de custo (se quiser)" hint="Serve para lhe sugerir a comissão dos afiliados. Os clientes não o vêem."><Input id="product-cost" inputMode="decimal" value={form.purchasePrice} onChange={set('purchasePrice')} /></Field>
        <Field id="product-stock" label="Quantos tem"><Input id="product-stock" inputMode="numeric" value={form.stock} onChange={set('stock')} /></Field>
      </div>
      {sells > 0 && (
        <p className="rounded-2xl bg-vn-hover px-4 py-3 text-sm text-vn-text">
          Por cada um vendido recebe <strong>{formatCurrency(sells - Math.round(sells * feeRate) / 100)}</strong>, já sem a taxa de {formatRate(feeRate)}.
        </p>
      )}
      {review && <p className="text-sm text-vn-accent">Mudou o que o cliente vê. O produto sai da venda até a nossa equipa o rever.</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>{product ? 'Guardar' : 'Enviar para revisão'}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Voltar</Button>
      </div>
    </form>
  )
}
