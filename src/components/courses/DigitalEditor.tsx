'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PanelState } from '@/components/stores/PanelState'
import { Segmented } from '@/components/stores/Segmented'
import { useList } from '@/components/stores/useList'
import { Button } from '@/components/ui/button'
import { count, SECTION } from '@/lib/courses/rules'
import type { DigitalDetail } from '@/lib/courses/editor'
import { DigitalForm } from './DigitalForm'
import { FilesEditor } from './FilesEditor'
import { LessonsEditor } from './LessonsEditor'
import { StatusBadge } from './StatusBadge'

/** Um curso ou infoproduto aberto para editar: conteúdo e página de venda. */
export function DigitalEditor({ id, feeRate, onClose }: { id: string; feeRate?: number; onClose: () => void }) {
  const api = `/api/cursos/gerir/${id}`
  const { data, state, saving, send, refresh, reload } = useList<DigitalDetail>(api)
  const [view, setView] = useState<'conteudo' | 'venda'>('conteudo')
  const [removing, setRemoving] = useState(false)

  if (state !== 'ready' || !data) {
    return (
      <div className="vn-card">
        <PanelState state={state === 'ready' ? 'error' : state} onRetry={reload} />
        {state === 'error' && <p className="text-center pb-8"><Button variant="ghost" onClick={onClose}>Voltar à lista</Button></p>}
      </div>
    )
  }

  const { kind, status, partner } = data
  const selling = status === 'venda'
  const canStart = status === 'rascunho' || status === 'pausa' || status === 'corrigir'
  const start = partner && status !== 'pausa' ? 'Enviar para revisão' : 'Pôr à venda'
  return (
    <div className="space-y-5">
      <header className="vn-card p-4 sm:p-5">
        <button type="button" onClick={onClose} className="inline-flex items-center gap-1.5 text-sm font-semibold text-vn-accent hover:underline mb-3"><ArrowLeft className="w-4 h-4" aria-hidden />Todos os cursos e infoprodutos</button>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-vn-muted">{SECTION[kind].item}{data.students > 0 && `, ${count(data.students, 'comprador', 'compradores')}`}</p>
            <h2 className="text-lg font-bold text-vn-text break-words">{data.details.name}</h2>
            <div className="mt-2"><StatusBadge status={status} /></div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/membros/${data.slug}`} target="_blank" className="vn-btn-soft">Ver como quem comprou</Link>
            {selling && <Link href={`${SECTION[kind].path}/${data.slug}`} target="_blank" className="vn-btn-soft">Ver na loja</Link>}
            {selling && <Button variant="outline" className="h-12" disabled={saving} onClick={() => send(api, { selling: false }, 'Saiu da venda. Quem já comprou continua a ver.')}>Tirar da venda</Button>}
            {canStart && <Button className="h-12" disabled={saving || !!data.missing} onClick={() => send(api, { selling: true }, partner && status !== 'pausa' ? 'Enviado. Avisamos quando for aprovado.' : 'Já está à venda.')}>{start}</Button>}
          </div>
        </div>
        {canStart && data.missing && <p className="mt-4 rounded-2xl bg-orange-500/10 border border-orange-500/40 px-4 py-3 text-sm text-vn-text">Antes de {partner ? 'enviar' : 'pôr à venda'}: {data.missing}</p>}
        {status === 'corrigir' && data.reason && <p className="mt-4 text-sm text-vn-text">A nossa equipa pediu uma correcção: {data.reason}</p>}
        {status === 'revisao' && <p className="mt-4 text-sm text-vn-muted">A nossa equipa está a ver. Avisamos por email e nas notificações.</p>}
      </header>

      <Segmented options={[{ value: 'conteudo', label: kind === 'course' ? 'Aulas' : 'Ficheiros' }, { value: 'venda', label: 'Página de venda' }]} value={view} onChange={setView} />

      {view === 'venda' && (
        <>
          <DigitalForm
            kind={kind} details={data.details} feeRate={partner ? feeRate : undefined} reviewed={partner && (selling || status === 'pausa')} saving={saving}
            onSave={async (input) => { await send(api, input, 'Guardado.') }}
          />
          <section className="vn-card p-4 sm:p-5 flex flex-wrap items-center gap-3 text-sm">
            <p className="mr-auto text-vn-muted">{removing ? `Apagar ${data.details.name}? Sai da venda e não volta.${data.students > 0 ? ' Quem já comprou continua a ver.' : ' As aulas e os ficheiros também são apagados.'}` : 'Já não quer isto na loja?'}</p>
            {removing && <Button size="sm" disabled={saving} onClick={async () => { if (await send(api, {}, 'Apagado.', 'DELETE')) onClose() }}>Apagar</Button>}
            <Button size="sm" variant="outline" onClick={() => setRemoving(!removing)}>{removing ? 'Voltar' : 'Apagar'}</Button>
          </section>
        </>
      )}
      {view === 'conteudo' && (kind === 'course'
        ? <LessonsEditor api={api} course={data} saving={saving} change={(body, done) => send(`${api}/conteudo`, body, done, 'POST')} onChanged={refresh} />
        : (
          <section className="vn-card p-4 sm:p-5">
            <h3 className="font-semibold text-vn-text">Ficheiros</h3>
            <p className="text-sm text-vn-muted mt-0.5 mb-4">É isto que o cliente descarrega depois de pagar. Mais ninguém os consegue abrir.</p>
            <FilesEditor api={api} files={data.files} lessonId={null} enabled={data.uploads} onChanged={refresh} />
          </section>
        ))}
    </div>
  )
}
