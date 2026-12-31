'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, CirclePlay, FileText, Pencil, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { count, durationLabel, lessonReady } from '@/lib/courses/rules'
import type { DigitalDetail } from '@/lib/courses/editor'
import { LessonForm } from './LessonForm'

interface Props {
  api: string
  course: DigitalDetail
  saving: boolean
  /** Envia uma alteração. Devolve true se ficou guardada. */
  change: (body: Record<string, unknown>, done: string) => Promise<boolean>
  onChanged: () => Promise<void>
}

const ICON = 'p-2 rounded-full text-vn-muted hover:bg-vn-hover hover:text-vn-text disabled:opacity-30 disabled:hover:bg-transparent'

/** Nome curto com um botão: serve para módulos e aulas novas. */
function NameForm({ id, label, button, initial = '', saving, onSubmit, onCancel }: { id: string; label: string; button: string; initial?: string; saving: boolean; onSubmit: (title: string) => Promise<boolean>; onCancel: () => void }) {
  const [title, setTitle] = useState(initial)
  return (
    <form className="flex flex-wrap items-end gap-2" onSubmit={async (e) => { e.preventDefault(); if (await onSubmit(title)) onCancel() }}>
      <div className="flex-1 basis-56">
        <label htmlFor={id} className="text-sm font-medium text-vn-text block mb-1">{label}</label>
        <Input id={id} value={title} maxLength={120} autoFocus onChange={(e) => setTitle(e.target.value)} />
      </div>
      <Button type="submit" disabled={saving || title.trim().length < 2}>{button}</Button>
      <Button type="button" variant="outline" onClick={onCancel}>Voltar</Button>
    </form>
  )
}

/** Módulos e aulas de um curso, por ordem. */
export function LessonsEditor({ api, course, saving, change, onChanged }: Props) {
  // 'modulo', 'nome:ID', 'video:ID', 'texto:ID', 'aula:ID', 'apagar:ID'
  const [open, setOpen] = useState(course.modules.length === 0 ? 'modulo' : '')
  const close = () => setOpen('')

  return (
    <div className="space-y-4">
      {course.modules.map((m, mi) => (
        <section key={m.id} className="vn-card overflow-hidden" aria-label={m.title}>
          <div className="p-4 sm:p-5">
            {open === `nome:${m.id}` ? (
              <NameForm id={`module-${m.id}`} label="Nome do módulo" button="Guardar" initial={m.title} saving={saving} onCancel={close} onSubmit={(title) => change({ action: 'nome-modulo', moduleId: m.id, title }, 'Nome guardado.')} />
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1 basis-48">
                  <h3 className="font-semibold text-vn-text break-words">{mi + 1}. {m.title}</h3>
                  <p className="text-sm text-vn-muted">{count(m.lessons.length, 'aula', 'aulas')}</p>
                </div>
                <div className="flex">
                  <button type="button" className={ICON} disabled={saving || mi === 0} aria-label={`Subir o módulo ${m.title}`} onClick={() => change({ action: 'mover-modulo', moduleId: m.id, up: true }, 'Ordem guardada.')}><ArrowUp className="w-4 h-4" aria-hidden /></button>
                  <button type="button" className={ICON} disabled={saving || mi === course.modules.length - 1} aria-label={`Descer o módulo ${m.title}`} onClick={() => change({ action: 'mover-modulo', moduleId: m.id, up: false }, 'Ordem guardada.')}><ArrowDown className="w-4 h-4" aria-hidden /></button>
                  <button type="button" className={ICON} aria-label={`Mudar o nome de ${m.title}`} onClick={() => setOpen(`nome:${m.id}`)}><Pencil className="w-4 h-4" aria-hidden /></button>
                  <button type="button" className={ICON} disabled={saving || m.lessons.length > 0} title={m.lessons.length > 0 ? 'Apague primeiro as aulas' : undefined} aria-label={`Apagar o módulo ${m.title}`} onClick={() => change({ action: 'apagar-modulo', moduleId: m.id }, 'Módulo apagado.')}><Trash2 className="w-4 h-4" aria-hidden /></button>
                </div>
              </div>
            )}
          </div>

          {m.lessons.length > 0 && (
            <ol className="border-t border-vn-border divide-y divide-vn-border">
              {m.lessons.map((l, li) => {
                const Icon = l.kind === 'video' ? CirclePlay : FileText
                const ready = lessonReady(l)
                return (
                  <li key={l.id}>
                    <div className="px-4 sm:px-5 py-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Icon className="w-5 h-5 text-vn-accent flex-shrink-0" aria-hidden />
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="text-sm font-medium text-vn-text break-words">{l.title}</p>
                        <p className={`text-sm ${ready ? 'text-vn-muted' : 'text-vn-accent'}`}>
                          {[ready ? (l.kind === 'video' ? durationLabel(l.duration) || 'Vídeo' : 'Texto') : l.kind === 'video' ? 'Falta o vídeo' : 'Ainda vazia', l.preview && 'grátis', l.files.some((f) => f.ready) && count(l.files.filter((f) => f.ready).length, 'ficheiro', 'ficheiros')].filter(Boolean).join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center ml-auto">
                        <button type="button" className={ICON} disabled={saving || li === 0} aria-label={`Subir a aula ${l.title}`} onClick={() => change({ action: 'mover-aula', lessonId: l.id, up: true }, 'Ordem guardada.')}><ArrowUp className="w-4 h-4" aria-hidden /></button>
                        <button type="button" className={ICON} disabled={saving || li === m.lessons.length - 1} aria-label={`Descer a aula ${l.title}`} onClick={() => change({ action: 'mover-aula', lessonId: l.id, up: false }, 'Ordem guardada.')}><ArrowDown className="w-4 h-4" aria-hidden /></button>
                        <button type="button" className={ICON} aria-label={`Apagar a aula ${l.title}`} onClick={() => setOpen(`apagar:${l.id}`)}><Trash2 className="w-4 h-4" aria-hidden /></button>
                        <Button type="button" size="sm" variant="secondary" className="ml-1" aria-expanded={open === `aula:${l.id}`} onClick={() => setOpen(open === `aula:${l.id}` ? '' : `aula:${l.id}`)}>Editar</Button>
                      </div>
                    </div>
                    {open === `apagar:${l.id}` && (
                      <div className="mx-4 sm:mx-5 mb-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 flex flex-wrap items-center gap-2 text-sm text-vn-text">
                        <p className="mr-auto">Apagar a aula {l.title}? O vídeo e os ficheiros dela não voltam.</p>
                        <Button type="button" size="sm" disabled={saving} onClick={async () => { await change({ action: 'apagar-aula', lessonId: l.id }, 'Aula apagada.'); close() }}>Apagar</Button>
                        <Button type="button" size="sm" variant="outline" onClick={close}>Voltar</Button>
                      </div>
                    )}
                    {open === `aula:${l.id}` && (
                      <LessonForm
                        api={api} lesson={l} videos={course.videos} uploads={course.uploads} saving={saving} onChanged={onChanged} onClose={close}
                        onSave={(values) => change({ action: 'guardar-aula', lessonId: l.id, ...values }, 'Aula guardada.')}
                      />
                    )}
                  </li>
                )
              })}
            </ol>
          )}

          <div className="border-t border-vn-border p-4 sm:px-5">
            {open === `video:${m.id}` || open === `texto:${m.id}` ? (
              <NameForm
                id={`lesson-${m.id}`} label={open.startsWith('video') ? 'Nome da aula em vídeo' : 'Nome da aula de texto'} button="Criar aula" saving={saving} onCancel={close}
                onSubmit={(title) => change({ action: 'guardar-aula', moduleId: m.id, title, kind: open.startsWith('video') ? 'video' : 'text' }, 'Aula criada. Carregue em Editar para pôr o conteúdo.')}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setOpen(`video:${m.id}`)}><Plus className="w-4 h-4 mr-1" aria-hidden />Aula em vídeo</Button>
                <Button type="button" size="sm" variant="outline" onClick={() => setOpen(`texto:${m.id}`)}><Plus className="w-4 h-4 mr-1" aria-hidden />Aula de texto</Button>
              </div>
            )}
          </div>
        </section>
      ))}

      {open === 'modulo' ? (
        <div className="vn-card p-4 sm:p-5">
          {course.modules.length === 0 && <p className="text-sm text-vn-muted mb-4">Um curso é feito de módulos, e cada módulo tem as suas aulas. Comece pelo primeiro.</p>}
          <NameForm id="module-new" label="Nome do módulo" button="Criar módulo" saving={saving} onCancel={close} onSubmit={(title) => change({ action: 'novo-modulo', title }, 'Módulo criado.')} />
        </div>
      ) : <Button type="button" variant="outline" onClick={() => setOpen('modulo')}><Plus className="w-4 h-4 mr-1.5" aria-hidden />Novo módulo</Button>}
    </div>
  )
}
