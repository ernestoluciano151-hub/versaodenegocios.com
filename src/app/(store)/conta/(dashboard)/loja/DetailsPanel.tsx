'use client'

import { useState } from 'react'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { readStoreDetails, storeDetailsError } from '@/lib/stores/details'
import { Field } from '@/components/stores/Field'
import { ImagePicker } from '@/components/stores/ImagePicker'
import type { MyStore } from './types'

export function DetailsPanel({ store, onSaved }: { store: MyStore; onSaved: () => Promise<void> }) {
  const { addToast } = useToast()
  const [form, setForm] = useState({ description: store.description ?? '', phone: store.phone ?? '', address: store.address ?? '' })
  const [logo, setLogo] = useState(store.logo ? [store.logo] : [])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = storeDetailsError({ ...readStoreDetails(form), name: 'Loja', nif: '000000000', onlyDigital: store.onlyDigital })
    setError(problem)
    if (problem) return
    setSaving(true)
    try {
      const res = await fetch('/api/conta/loja', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, logo: logo[0] ?? null }) })
      if (!res.ok) { setError((await res.json().catch(() => null))?.error ?? 'Não conseguimos guardar. Tente de novo.'); return }
      addToast('success', 'Dados guardados.')
      await onSaved()
    } catch {
      setError('Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="vn-card p-5 sm:p-7 space-y-4 max-w-2xl">
      <div>
        <h2 className="font-semibold text-vn-text">Dados da loja</h2>
        <p className="text-sm text-vn-muted mt-0.5">{store.name}, NIF {store.nif}. Para mudar o nome ou o NIF, fale connosco.</p>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-vn-text mb-2">Logótipo</legend>
        <ImagePicker id="store-logo" images={logo} max={1} onChange={setLogo} onError={setError} />
      </fieldset>
      <Field id="store-description" label="O que vende"><Textarea id="store-description" value={form.description} maxLength={400} onChange={set('description')} /></Field>
      <Field id="store-phone" label="Telefone"><Input id="store-phone" type="tel" value={form.phone} onChange={set('phone')} /></Field>
      <Field id="store-address" label="Morada de recolha" hint={store.onlyDigital ? 'Só é precisa se quiser vender também produtos com entrega. É onde os vamos buscar.' : 'É onde vamos buscar os produtos. Os clientes não a vêem.'}><Input id="store-address" value={form.address} maxLength={200} onChange={set('address')} /></Field>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <Button type="submit" loading={saving}>Guardar</Button>
    </form>
  )
}
