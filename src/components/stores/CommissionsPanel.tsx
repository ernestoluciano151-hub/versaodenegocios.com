'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Lightbulb, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { COMMISSION_STEP, commissionError, formatRate, type CommissionRules, type Recommendation } from '@/lib/affiliate/commission'
import { formatCurrency } from '@/lib/utils'
import { CommissionRulesCard } from './CommissionRulesCard'
import { PanelState, type LoadState } from './PanelState'

interface Row {
  id: string
  name: string
  image: string | null
  category: string
  stock: number
  price: number
  cost: number | null
  rate: number | null
  effective: number
  recommendation: Recommendation
}

/** Aceita "2,5" e "2.5"; vazio tira o produto do programa. */
const parse = (text: string) => (text.trim() === '' ? null : Number(text.trim().replace(',', '.')))
const show = (rate: number | null) => (rate === null ? '' : String(rate).replace('.', ','))

/** `api`: onde estão as comissões desta loja. `productHref`: onde se preenche o preço de custo. */
export function CommissionsPanel({ api, productHref }: { api: string; productHref: (id: string) => string }) {
  const { addToast } = useToast()
  const [rows, setRows] = useState<Row[]>([])
  const [rules, setRules] = useState<(CommissionRules & { affiliatesOpen: boolean }) | null>(null)
  const [feeRate, setFeeRate] = useState(0)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [state, setState] = useState<LoadState>('loading')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${api}/commissions`)
      if (!res.ok) throw new Error(String(res.status))
      const data = await res.json()
      setRows(data.products)
      setRules({ ...data.rules, affiliatesOpen: data.affiliatesOpen })
      setFeeRate(data.feeRate)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [api])

  useEffect(() => { void (async () => { await load() })() }, [load])

  if (state !== 'ready' || !rules) {
    return <div className="bg-vn-solid rounded-3xl border border-vn-border"><PanelState state={state} onRetry={() => { setState('loading'); load() }} /></div>
  }

  const text = (row: Row) => draft[row.id] ?? show(row.rate)
  const problem = (row: Row) => {
    const rate = parse(text(row))
    return rate === null || rate === row.rate ? '' : commissionError(rate, row.price, row.cost, rules)
  }
  const changed = rows.filter((r) => parse(text(r)) !== r.rate)
  const invalid = changed.some((r) => problem(r))
  const suggested = rows.filter((r) => parse(text(r)) === null && r.recommendation.rate !== null)
  const missingCost = rows.filter((r) => r.cost === null).length

  const edit = (id: string, value: string) => setDraft((d) => ({ ...d, [id]: value }))

  async function save() {
    setSaving(true)
    try {
      const res = await fetch(`${api}/commissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: changed.map((r) => ({ productId: r.id, rate: parse(text(r)) })) }),
      })
      if (!res.ok) {
        addToast('error', (await res.json().catch(() => null))?.error ?? 'Não conseguimos guardar. Tente de novo.')
        return
      }
      addToast('success', 'Comissões guardadas.')
      await load()
      setDraft({})
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <CommissionRulesCard api={api} key={JSON.stringify(rules)} rules={rules} onSaved={load} />

      <section className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden" aria-labelledby="commissions-title">
        <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
          <div className="max-w-xl">
            <h2 id="commissions-title" className="font-semibold text-vn-text">Comissão de cada produto</h2>
            <p className="text-sm text-vn-muted mt-0.5">
              Campo vazio quer dizer que o produto não entra no programa.
              {feeRate > 0 && ` A margem já desconta a taxa de ${formatRate(feeRate)} da VN Commerce.`}
              {missingCost > 0 && ` ${missingCost === 1 ? 'Falta o preço de custo num produto' : `Falta o preço de custo em ${missingCost} produtos`}, por isso aí a recomendação é só uma estimativa.`}
            </p>
          </div>
          {suggested.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDraft((d) => ({ ...d, ...Object.fromEntries(suggested.map((r) => [r.id, show(r.recommendation.rate)])) }))}
            >
              <Lightbulb className="w-4 h-4" /> Preencher vazios com o recomendado
            </Button>
          )}
        </div>

        {rows.length === 0 && <p className="p-10 text-center text-sm text-vn-muted">Não há produtos à venda.</p>}

        <ul className="divide-y divide-vn-border">
          {rows.map((row) => {
            const rec = row.recommendation
            const rate = parse(text(row))
            const error = problem(row)
            return (
              <li key={row.id} className="p-4 sm:p-5 flex flex-wrap md:flex-nowrap items-start gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1 basis-full md:basis-0">
                  <span className="relative w-12 h-12 rounded-2xl bg-white border border-vn-border overflow-hidden flex-shrink-0 flex items-center justify-center">
                    {row.image ? <Image src={row.image} alt="" fill sizes="48px" className="object-contain p-1" /> : <Package className="w-5 h-5 text-gray-400" />}
                  </span>
                  <div className="min-w-0">
                    <p className="font-medium text-vn-text text-sm line-clamp-2">{row.name}</p>
                    <p className="text-sm text-vn-muted">{formatCurrency(row.price)}, {row.stock} em stock</p>
                    <p className="text-sm text-vn-muted mt-1">
                      {rec.reason}{' '}
                      {rec.estimate && <Link href={productHref(row.id)} className="font-medium text-vn-accent hover:underline">Preencher custo</Link>}
                    </p>
                  </div>
                </div>

                <div className="w-full md:w-72 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="relative w-28">
                      <label htmlFor={`rate-${row.id}`} className="sr-only">Comissão de {row.name} em percentagem</label>
                      <Input
                        id={`rate-${row.id}`}
                        inputMode="decimal"
                        value={text(row)}
                        disabled={rec.cap === 0 && row.rate === null}
                        aria-invalid={!!error}
                        onChange={(e) => edit(row.id, e.target.value)}
                        className="pr-8"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-vn-muted pointer-events-none">%</span>
                    </div>
                    {rec.rate !== null && rate !== rec.rate && (
                      <Button size="sm" variant="secondary" onClick={() => edit(row.id, show(rec.rate))}>Usar {formatRate(rec.rate)}</Button>
                    )}
                    {rec.rate !== null && rate === rec.rate && <span className="text-sm text-green-700 dark:text-green-300">Recomendada</span>}
                  </div>
                  {error
                    ? <p role="alert" className="text-sm text-red-700 dark:text-red-300 mt-1.5">{error}</p>
                    : rate !== null && rate > 0
                      ? <p className="text-sm text-vn-muted mt-1.5">{formatCurrency(Math.round(row.price * (rate === row.rate ? row.effective : rate)) / 100)} por venda{rec.cap > 0 ? `, máximo ${formatRate(rec.cap)}` : ''}</p>
                      : rec.cap > 0 && <p className="text-sm text-vn-muted mt-1.5">Fora do programa</p>}
                  {!error && rate === row.rate && row.rate !== null && row.effective < row.rate && (
                    <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                      {row.effective > 0
                        ? `O preço ou o custo mudou e a margem encolheu. Neste momento só se paga ${formatRate(row.effective)}.`
                        : 'O preço ou o custo mudou e já não há margem. Neste momento não se paga comissão.'}
                    </p>
                  )}
                </div>
              </li>
            )
          })}
        </ul>

        {changed.length > 0 && (
          <div className="sticky bottom-0 bg-vn-solid border-t border-vn-border p-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-vn-text">{changed.length === 1 ? '1 alteração por guardar' : `${changed.length} alterações por guardar`}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setDraft({})} disabled={saving}>Desfazer</Button>
              <Button size="sm" onClick={save} disabled={invalid} loading={saving}>Guardar comissões</Button>
            </div>
          </div>
        )}
      </section>
      <p className="text-sm text-vn-muted">As percentagens andam de {formatRate(COMMISSION_STEP)} em {formatRate(COMMISSION_STEP)}. Uma mudança só conta para encomendas novas.</p>
    </div>
  )
}
