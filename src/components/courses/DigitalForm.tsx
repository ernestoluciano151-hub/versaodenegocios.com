'use client'

import { useState } from 'react'
import { Field } from '@/components/stores/Field'
import { ImagePicker } from '@/components/stores/ImagePicker'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { formatRate } from '@/lib/affiliate/commission'
import { ACCESS_CHOICES, digitalChanged, digitalError, LEVELS, MAX_OUTCOMES, SECTION, TOPICS, type DigitalInput, type DigitalKind } from '@/lib/courses/rules'
import { parseMoney } from '@/lib/money'
import { formatCurrency } from '@/lib/utils'

interface Props {
  kind: DigitalKind
  details?: DigitalInput
  /** Taxa da loja parceira. Sem ela é a VN Commerce a vender. */
  feeRate?: number
  /** Está à venda e passa por revisão se mudar o que o cliente vê */
  reviewed?: boolean
  saving: boolean
  onSave: (input: DigitalInput) => Promise<void>
  onCancel?: () => void
}

const written = (value: number | null | undefined) => (value === null || value === undefined ? '' : String(value).replace('.', ','))

/** Página de venda: o que o cliente vê antes de comprar, o preço e o prazo. */
export function DigitalForm({ kind, details, feeRate, reviewed, saving, onSave, onCancel }: Props) {
  const course = kind === 'course'
  const [form, setForm] = useState({
    name: details?.name ?? '', author: details?.author ?? '', description: details?.description ?? '', topic: details?.topic ?? '', level: details?.level ?? '',
    outcomes: details?.outcomes.join('\n') ?? '', access: String(details?.accessDays ?? ''), price: written(details?.price), salePrice: written(details?.salePrice),
  })
  const [images, setImages] = useState(details?.images ?? [])
  const [certificate, setCertificate] = useState(details?.certificate ?? false)
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  const value: DigitalInput = {
    name: form.name.trim().replace(/\s+/g, ' '), author: form.author.trim().replace(/\s+/g, ' '), description: form.description.trim(), topic: form.topic, level: course ? form.level : '', images,
    outcomes: form.outcomes.split('\n').map((o) => o.trim().replace(/\s+/g, ' ')).filter(Boolean), accessDays: form.access ? Number(form.access) : null, certificate: course && certificate,
    price: parseMoney(form.price), salePrice: form.salePrice.trim() ? parseMoney(form.salePrice) : null,
  }
  const sells = value.salePrice ?? value.price

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const problem = digitalError(kind, value)
    setError(problem)
    if (!problem) await onSave(value)
  }

  return (
    <form onSubmit={submit} noValidate className="vn-card p-5 sm:p-7 space-y-6">
      {!details && <h2 className="text-lg font-bold text-vn-text">Novo {SECTION[kind].one}</h2>}
      <fieldset>
        <legend className="text-sm font-medium text-vn-text mb-2">Capa, de preferência ao baixo</legend>
        <ImagePicker id="digital-cover" images={images} max={1} wide api="/api/cursos/gerir/capa" onChange={setImages} onError={setError} />
      </fieldset>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="sm:col-span-2"><Field id="digital-name" label="Título"><Input id="digital-name" value={form.name} maxLength={120} onChange={set('name')} /></Field></div>
        <Field id="digital-author" label={course ? 'Quem dá o curso' : 'Autor'}><Input id="digital-author" value={form.author} maxLength={80} onChange={set('author')} /></Field>
        <Field id="digital-topic" label="Tema">
          <select id="digital-topic" value={form.topic} onChange={set('topic')} className="vn-input w-full">
            <option value="">Escolha</option>
            {TOPICS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        {course && (
          <Field id="digital-level" label="Nível">
            <select id="digital-level" value={form.level} onChange={set('level')} className="vn-input w-full">
              <option value="">Escolha</option>
              {LEVELS.map((l) => <option key={l}>{l}</option>)}
            </select>
          </Field>
        )}
        <Field id="digital-access" label="Durante quanto tempo se pode ver" hint="Conta a partir do dia em que o pagamento é confirmado.">
          <select id="digital-access" value={form.access} onChange={set('access')} className="vn-input w-full">
            {ACCESS_CHOICES.map((c) => <option key={c.label} value={c.days ?? ''}>{c.label}</option>)}
          </select>
        </Field>
        <div className="sm:col-span-2"><Field id="digital-description" label="Descrição" hint="Do que trata, para quem é e o que é preciso saber antes."><Textarea id="digital-description" value={form.description} maxLength={8000} className="min-h-36" onChange={set('description')} /></Field></div>
        <div className="sm:col-span-2">
          <Field id="digital-outcomes" label={course ? 'O que se vai aprender' : 'O que se recebe'} hint={`Um ponto por linha, até ${MAX_OUTCOMES}.`}><Textarea id="digital-outcomes" value={form.outcomes} className="min-h-28" onChange={set('outcomes')} /></Field>
        </div>
      </div>
      {course && (
        <label className="flex items-start gap-3 text-sm text-vn-text cursor-pointer">
          <Checkbox checked={certificate} onCheckedChange={(v) => setCertificate(v === true)} className="mt-0.5" />
          <span>Dar um certificado de participação a quem vir todas as aulas.</span>
        </label>
      )}
      <div className="grid sm:grid-cols-2 gap-4 pt-5 border-t border-vn-border">
        <Field id="digital-price" label="Preço (Kz)"><Input id="digital-price" inputMode="decimal" value={form.price} onChange={set('price')} /></Field>
        <Field id="digital-sale" label="Preço de promoção (se tiver)"><Input id="digital-sale" inputMode="decimal" value={form.salePrice} onChange={set('salePrice')} /></Field>
      </div>
      {feeRate !== undefined && sells > 0 && (
        <p className="rounded-2xl bg-vn-hover px-4 py-3 text-sm text-vn-text">
          Por cada venda recebe <strong>{formatCurrency(sells - Math.round(sells * feeRate) / 100)}</strong>, já sem a taxa de {formatRate(feeRate)}.
        </p>
      )}
      {reviewed && details && digitalChanged(details, value) && <p className="text-sm text-vn-accent">Mudou o que o cliente vê. Sai da venda até a nossa equipa rever. Quem já comprou continua a ver.</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={saving}>{details ? 'Guardar' : course ? 'Guardar e pôr as aulas' : 'Guardar e pôr os ficheiros'}</Button>
        {onCancel && <Button type="button" variant="outline" onClick={onCancel}>Voltar</Button>}
      </div>
    </form>
  )
}
