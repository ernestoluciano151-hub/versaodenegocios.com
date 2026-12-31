'use client'

import { useState } from 'react'
import Image from 'next/image'
import { BookOpen, FileText, Plus } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { useList } from '@/components/stores/useList'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { count, SECTION, type DigitalInput, type DigitalKind } from '@/lib/courses/rules'
import type { DigitalCard } from '@/lib/courses/editor'
import { formatCurrency } from '@/lib/utils'
import { DigitalEditor } from './DigitalEditor'
import { DigitalForm } from './DigitalForm'
import { StatusBadge } from './StatusBadge'

const API = '/api/cursos/gerir'

/** Cursos e infoprodutos de quem vende: o mesmo painel no admin e na loja parceira. */
export function DigitalPanel({ feeRate, editing }: { feeRate?: number; editing?: string }) {
  const { addToast } = useToast()
  const { data, state, refresh, reload } = useList<DigitalCard[]>(API)
  const [creating, setCreating] = useState<DigitalKind | null>(null)
  const [open, setOpen] = useState(editing ?? '')
  const [saving, setSaving] = useState(false)

  async function create(kind: DigitalKind, input: DigitalInput) {
    setSaving(true)
    try {
      const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...input, kind }) })
      const body = await res.json().catch(() => null)
      if (!res.ok) { addToast('error', body?.error ?? 'Não conseguimos guardar. Tente de novo.'); return }
      setCreating(null)
      setOpen(body.id)
      void refresh()
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  if (creating) return <DigitalForm key={creating} kind={creating} feeRate={feeRate} saving={saving} onSave={(input) => create(creating, input)} onCancel={() => setCreating(null)} />
  if (open) return <DigitalEditor key={open} id={open} feeRate={feeRate} onClose={() => { setOpen(''); void refresh() }} />

  const items = data ?? []
  return (
    <section className="vn-card overflow-hidden" aria-labelledby="digital-title">
      <div className="p-4 sm:p-5 border-b border-vn-border flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="digital-title" className="font-semibold text-vn-text">Cursos e infoprodutos</h2>
          <p className="text-sm text-vn-muted mt-0.5">Um curso tem aulas. Um infoproduto é para descarregar, como um livro digital ou um modelo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setCreating('course')}><Plus className="w-4 h-4 mr-1.5" aria-hidden />Novo curso</Button>
          <Button variant="secondary" onClick={() => setCreating('download')}><Plus className="w-4 h-4 mr-1.5" aria-hidden />Novo infoproduto</Button>
        </div>
      </div>
      <PanelState state={state} onRetry={reload} />
      {state === 'ready' && items.length === 0 && (
        <div className="p-10 text-center">
          <BookOpen className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" aria-hidden />
          <p className="text-vn-muted text-sm">Ainda não tem nenhum. Crie o primeiro: só aparece na loja quando estiver pronto.</p>
        </div>
      )}
      {state === 'ready' && items.length > 0 && (
        <ul className="divide-y divide-vn-border">
          {items.map((p) => {
            const Icon = p.kind === 'course' ? BookOpen : FileText
            return (
              <li key={p.id} className="p-4 sm:p-5 flex flex-wrap sm:flex-nowrap items-start gap-4">
                <span className="relative w-28 aspect-video rounded-xl bg-orange-500/15 overflow-hidden flex-shrink-0 flex items-center justify-center">
                  {p.image ? <Image src={p.image} alt="" fill sizes="112px" className="object-cover" /> : <Icon className="w-6 h-6 text-vn-accent" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1 basis-[calc(100%-8rem)] sm:basis-0">
                  <p className="font-medium text-vn-text break-words">{p.name}</p>
                  <p className="text-sm text-vn-muted mt-0.5">
                    {[SECTION[p.kind].item, formatCurrency(p.salePrice ?? p.price), p.kind === 'course' ? count(p.lessons, 'aula', 'aulas') : count(p.files, 'ficheiro', 'ficheiros'), p.students > 0 && count(p.students, 'comprador', 'compradores')].filter(Boolean).join(' · ')}
                  </p>
                  <div className="mt-2"><StatusBadge status={p.status} /></div>
                  {p.status === 'corrigir' && <p className="text-sm text-vn-text mt-2">Motivo: {p.reason}</p>}
                </div>
                <Button size="sm" variant="secondary" onClick={() => setOpen(p.id)}>Abrir</Button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
