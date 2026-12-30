'use client'

import { useState } from 'react'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/components/ui/toast'
import { formatRate, rulesError, type CommissionRules } from '@/lib/affiliate/commission'

type Rules = CommissionRules & { affiliatesOpen: boolean }

const FIELDS: { key: keyof CommissionRules; label: string; help: string }[] = [
  { key: 'minCommission', label: 'Comissão mínima', help: 'Abaixo disto não vale a pena para o afiliado.' },
  { key: 'maxCommission', label: 'Comissão máxima', help: 'Nenhum produto pode passar daqui.' },
  { key: 'maxMarginShare', label: 'Parte da margem', help: 'O máximo que a comissão pode levar do seu lucro.' },
  { key: 'maxWithoutCost', label: 'Máximo sem preço de custo', help: 'Para produtos em que não se sabe a margem.' },
]

export function CommissionRulesCard({ api, rules, onSaved }: { api: string; rules: Rules; onSaved: () => Promise<void> }) {
  const { addToast } = useToast()
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [affiliatesOpen, setAffiliatesOpen] = useState(rules.affiliatesOpen)
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, String(rules[f.key]).replace('.', ',')])) as Record<keyof CommissionRules, string>)

  const parsed = Object.fromEntries(FIELDS.map((f) => [f.key, values[f.key].trim() ? Number(values[f.key].replace(',', '.')) : NaN])) as unknown as CommissionRules
  const error = rulesError(parsed)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await fetch(`${api}/commissions/rules`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed, affiliatesOpen }),
      })
      if (!res.ok) {
        addToast('error', (await res.json().catch(() => null))?.error ?? 'Não conseguimos guardar. Tente de novo.')
        return
      }
      addToast('success', 'Regras guardadas.')
      await onSaved()
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="bg-vn-solid rounded-3xl border border-vn-border">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="w-full p-4 sm:p-5 flex items-center gap-3 text-left">
        <ShieldCheck className="w-5 h-5 text-vn-accent flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-semibold text-vn-text">Regras da comissão</span>
          <span className="block text-sm text-vn-muted">
            Entre {formatRate(rules.minCommission)} e {formatRate(rules.maxCommission)}, sem levar mais de {formatRate(rules.maxMarginShare)} da margem. {rules.affiliatesOpen ? 'Aceita novos afiliados.' : 'Não aceita novos afiliados.'}
          </span>
        </span>
        <ChevronDown className={`w-5 h-5 text-vn-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <form onSubmit={save} className="px-4 sm:px-5 pb-5 space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <label htmlFor={f.key} className="text-sm font-medium text-vn-text block mb-1">{f.label} (%)</label>
                <Input id={f.key} inputMode="decimal" value={values[f.key]} onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))} />
                <p className="text-sm text-vn-muted mt-1">{f.help}</p>
              </div>
            ))}
          </div>
          <label className="flex items-center gap-3 text-sm text-vn-text">
            <Switch checked={affiliatesOpen} onCheckedChange={setAffiliatesOpen} /> Aceitar pedidos de novos afiliados
          </label>
          {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <Button type="submit" size="sm" disabled={!!error} loading={saving}>Guardar regras</Button>
        </form>
      )}
    </section>
  )
}
