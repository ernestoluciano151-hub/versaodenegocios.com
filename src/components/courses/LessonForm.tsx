'use client'

import { useEffect, useState } from 'react'
import { CircleCheck, Loader2, TriangleAlert, Video } from 'lucide-react'
import { Field } from '@/components/stores/Field'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { durationLabel } from '@/lib/courses/rules'
import type { DigitalDetail } from '@/lib/courses/editor'
import { FilesEditor } from './FilesEditor'
import { uploadVideo, UploadError } from './upload'

export type Lesson = DigitalDetail['modules'][number]['lessons'][number]

function VideoEditor({ api, lesson, enabled, onChanged }: { api: string; lesson: Lesson; enabled: boolean; onChanged: () => Promise<void> }) {
  const [percent, setPercent] = useState<number | null>(null)
  const [error, setError] = useState('')
  const waiting = lesson.videoState === 'processing'

  // Enquanto a Cloudflare prepara o vídeo, volta a perguntar de vez em quando
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => void onChanged(), 15_000)
    return () => clearInterval(timer)
  }, [waiting, onChanged])

  // Fechar a página a meio perde o envio
  useEffect(() => {
    if (percent === null) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [percent])

  async function send(file: File | undefined) {
    if (!file) return
    setError('')
    setPercent(0)
    try {
      await uploadVideo(api, file, lesson.id, setPercent)
    } catch (err) {
      setError(err instanceof UploadError ? err.message : 'Não conseguimos carregar o vídeo. Tente de novo.')
    } finally {
      setPercent(null)
      await onChanged()
    }
  }

  const has = lesson.videoState === 'ready' || waiting
  return (
    <div className="space-y-3">
      {has && (
        <p className="flex items-center gap-2 text-sm text-vn-text">
          {waiting ? <Loader2 className="w-5 h-5 animate-spin text-vn-accent" aria-hidden /> : <CircleCheck className="w-5 h-5 text-green-700 dark:text-green-300" aria-hidden />}
          {waiting ? 'O vídeo chegou e está a ser preparado. Demora uns minutos.' : `Vídeo pronto${lesson.duration ? `, ${durationLabel(lesson.duration)}` : ''}.`}
        </p>
      )}
      {lesson.videoState === 'error' && <p className="flex items-center gap-2 text-sm text-vn-text"><TriangleAlert className="w-5 h-5 text-vn-accent" aria-hidden />Não foi possível preparar este vídeo. Carregue-o outra vez, de preferência em MP4.</p>}
      {percent !== null ? (
        <div role="status" className="rounded-2xl border border-vn-border p-4 text-sm">
          <p className="text-vn-text">A enviar o vídeo, {percent}%</p>
          <progress value={percent} max={100} className="vn-progress mt-3" aria-label="Quanto já enviou" />
          <p className="text-vn-muted mt-2">Não feche esta página até acabar. Se a internet falhar, continua de onde ficou.</p>
        </div>
      ) : enabled ? (
        <label htmlFor={`video-${lesson.id}`} className="vn-btn-soft cursor-pointer focus-within:ring-2 focus-within:ring-orange-500">
          <Video className="w-4 h-4" aria-hidden />{has ? 'Trocar o vídeo' : 'Carregar vídeo'}
          <input id={`video-${lesson.id}`} type="file" accept="video/*,.mkv" className="sr-only" onChange={(e) => { void send(e.target.files?.[0]); e.target.value = '' }} />
        </label>
      ) : <p className="text-sm text-vn-muted">Os vídeos ainda não estão ligados. Pode preparar o texto e os ficheiros, e carregar o vídeo depois.</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    </div>
  )
}

interface Props {
  api: string
  lesson: Lesson
  videos: boolean
  uploads: boolean
  saving: boolean
  onSave: (values: { title: string; text: string; preview: boolean }) => Promise<boolean>
  onChanged: () => Promise<void>
  onClose: () => void
}

/** Uma aula aberta: nome, vídeo, texto, ficheiros e se se pode ver sem comprar. */
export function LessonForm({ api, lesson, videos, uploads, saving, onSave, onChanged, onClose }: Props) {
  const [title, setTitle] = useState(lesson.title)
  const [text, setText] = useState(lesson.text)
  const [preview, setPreview] = useState(lesson.preview)
  return (
    <div className="border-t border-vn-border p-4 sm:p-5 space-y-5 bg-vn-hover/40">
      <Field id={`title-${lesson.id}`} label="Nome da aula"><Input id={`title-${lesson.id}`} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} /></Field>
      {lesson.kind === 'video' && (
        <div>
          <p className="text-sm font-medium text-vn-text mb-2">Vídeo</p>
          <VideoEditor api={api} lesson={lesson} enabled={videos} onChanged={onChanged} />
        </div>
      )}
      <Field id={`text-${lesson.id}`} label={lesson.kind === 'video' ? 'Notas da aula (se quiser)' : 'Texto da aula'}>
        <Textarea id={`text-${lesson.id}`} value={text} maxLength={40_000} className="min-h-36" onChange={(e) => setText(e.target.value)} />
      </Field>
      <div>
        <p className="text-sm font-medium text-vn-text mb-2">Ficheiros da aula (se tiver)</p>
        <FilesEditor api={api} files={lesson.files} lessonId={lesson.id} enabled={uploads} onChanged={onChanged} />
      </div>
      <label className="flex items-start gap-3 text-sm text-vn-text cursor-pointer">
        <Checkbox checked={preview} onCheckedChange={(v) => setPreview(v === true)} className="mt-0.5" />
        <span>Aula grátis: qualquer pessoa a pode ver antes de comprar.</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" loading={saving} onClick={async () => { if (await onSave({ title, text, preview })) onClose() }}>Guardar aula</Button>
        <Button type="button" variant="outline" onClick={onClose}>Fechar</Button>
      </div>
    </div>
  )
}
