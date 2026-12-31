'use client'

import { useState } from 'react'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatRate } from '@/lib/affiliate/commission'
import { readStoreDetails, storeDetailsError } from '@/lib/stores/details'
import { Field } from '@/components/stores/Field'
import type { MyStore } from './types'

/** Pedido para abrir loja, ou para corrigir um que foi recusado. */
export function ApplyForm({ store, digital, feeRate, onSent }: { store: MyStore | null; digital: boolean; feeRate: number; onSent: () => Promise<void> }) {
  const { addToast } = useToast()
  const [form, setForm] = useState({
    name: store?.name ?? '', description: store?.description ?? '', phone: store?.phone ?? '', nif: store?.nif ?? '', address: store?.address ?? '',
  })
  const [onlyDigital, setOnlyDigital] = useState(store?.onlyDigital ?? digital)
  const [terms, setTerms] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  const value = { ...form, onlyDigital, address: onlyDigital ? '' : form.address }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = storeDetailsError(readStoreDetails(value)) || (terms ? '' : 'Para abrir loja tem de aceitar as condições.')
    setError(problem)
    if (problem) return
    setSaving(true)
    try {
      const res = await fetch('/api/conta/loja', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...value, terms }) })
      if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? 'Não conseguimos enviar. Tente de novo.'); return }
      addToast('success', 'Pedido enviado.')
      await onSent()
    } catch {
      setError('Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-vn-text">Abra a sua loja na VN Commerce</h1>
        <p className="text-vn-muted text-sm mt-1 max-w-prose">{onlyDigital ? 'Ponha os seus cursos e infoprodutos à venda aqui. Nós tratamos do pagamento e do acesso de quem compra.' : 'Ponha os seus produtos à venda aqui. Nós tratamos do pagamento e da entrega ao cliente.'}</p>
      </div>
      {store?.reason && (
        <p role="status" className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-5 text-sm text-vn-text">
          <strong>O pedido anterior não foi aceite.</strong> Motivo: {store.reason} Corrija e envie outra vez.
        </p>
      )}
      <div className="grid lg:grid-cols-[minmax(0,1fr)_20rem] gap-5 items-start">
        <form onSubmit={submit} noValidate className="vn-card p-5 sm:p-7 space-y-4">
          <Field id="store-name" label="Nome da loja" hint="É o nome que os clientes vão ver.">
            <Input id="store-name" value={form.name} maxLength={60} onChange={set('name')} />
          </Field>
          <Field id="store-description" label="O que vende">
            <Textarea id="store-description" value={form.description} maxLength={400} onChange={set('description')} placeholder={onlyDigital ? 'Por exemplo: cursos de fotografia e modelos para redes sociais.' : 'Por exemplo: capas, carregadores e auriculares para telemóvel.'} />
          </Field>
          <div className="grid sm:grid-cols-2 gap-4">
            <Field id="store-phone" label="Telefone"><Input id="store-phone" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} /></Field>
            <Field id="store-nif" label="NIF" hint="Só nós o vemos."><Input id="store-nif" value={form.nif} onChange={set('nif')} /></Field>
          </div>
          <fieldset>
            <legend className="text-sm font-medium text-vn-text mb-2">Que tipo de coisas vai vender</legend>
            <div className="grid sm:grid-cols-2 gap-3">
              {[{ value: false, title: 'Produtos com entrega', text: 'Também pode vender cursos.' }, { value: true, title: 'Só cursos e infoprodutos', text: 'Sem nada para entregar.' }].map((o) => (
                <label key={o.title} className={`flex items-start gap-3 rounded-2xl border-2 p-4 cursor-pointer text-sm ${onlyDigital === o.value ? 'border-orange-500 bg-orange-500/10' : 'border-vn-border hover:border-orange-500/50'}`}>
                  <input type="radio" name="store-kind" checked={onlyDigital === o.value} onChange={() => setOnlyDigital(o.value)} className="w-5 h-5 flex-shrink-0 accent-orange-500" />
                  <span><span className="block font-semibold text-vn-text">{o.title}</span><span className="text-vn-muted">{o.text}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
          {!onlyDigital && (
            <Field id="store-address" label="Morada de recolha" hint="É onde vamos buscar os produtos. Os clientes não a vêem.">
              <Input id="store-address" value={form.address} maxLength={200} onChange={set('address')} />
            </Field>
          )}
          <label className="flex items-start gap-3 text-sm text-vn-text cursor-pointer">
            <Checkbox checked={terms} onCheckedChange={(v) => setTerms(v === true)} className="mt-0.5" />
            <span>Li e aceito as condições para vender na VN Commerce.</span>
          </label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <Button type="submit" loading={saving}>Pedir para abrir loja</Button>
        </form>
        <section className="vn-card p-5 sm:p-6" aria-labelledby="terms-title">
          <h2 id="terms-title" className="font-semibold text-vn-text mb-3">Condições</h2>
          <ul className="space-y-3 text-sm text-vn-muted list-disc pl-4 marker:text-vn-accent">
            <li>De cada venda entregue, <strong className="text-vn-text">{formatRate(feeRate)}</strong> fica para a VN Commerce. O resto é seu.</li>
            <li>O cliente paga à VN Commerce. O valor entra no seu saldo quando a encomenda é entregue. Nos cursos e infoprodutos é logo que o pagamento é confirmado. Depois pede para o receber.</li>
            {!onlyDigital && <li>Prepara os produtos e nós vamos buscá-los para entregar ao cliente.</li>}
            <li>Quem compra um curso ou infoproduto fica com ele durante o prazo que escolher, mesmo que o tire da venda.</li>
            <li>Cada produto é visto pela nossa equipa antes de ficar à venda.</li>
            <li>{onlyDigital ? 'Só pode vender o que é seu, ou que tem autorização para vender.' : 'Só pode vender produtos seus, verdadeiros e com o stock certo.'}</li>
            <li>Se uma encomenda for anulada ou devolvida, o valor dela sai do seu saldo.</li>
            <li>Se aceitar afiliados, a comissão deles sai da sua parte. É a loja que a escolhe.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
