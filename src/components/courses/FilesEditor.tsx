'use client'

import { useState } from 'react'
import { FileText, Loader2, Upload } from 'lucide-react'
import { useToast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import { FILE_TYPES, sizeLabel } from '@/lib/courses/rules'
import { uploadFile, UploadError } from './upload'

interface Props {
  api: string
  files: { id: string; name: string; size: number; ready: boolean }[]
  lessonId: string | null
  /** false enquanto o servidor não tiver onde os guardar */
  enabled: boolean
  onChanged: () => Promise<void>
}

/** Ficheiros que o cliente descarrega depois de comprar. */
export function FilesEditor({ api, files, lessonId, enabled, onChanged }: Props) {
  const { addToast } = useToast()
  const [sending, setSending] = useState<{ name: string; percent: number } | null>(null)
  const [removing, setRemoving] = useState('')
  const [error, setError] = useState('')
  const id = `files-${lessonId ?? 'product'}`

  async function add(list: FileList | null) {
    setError('')
    for (const file of Array.from(list ?? [])) {
      setSending({ name: file.name, percent: 0 })
      try {
        await uploadFile(api, file, lessonId, (percent) => setSending({ name: file.name, percent }))
        addToast('success', 'Ficheiro carregado.')
      } catch (err) {
        setError(`${file.name}: ${err instanceof UploadError ? err.message : 'Não conseguimos carregar. Tente de novo.'}`)
        break
      }
    }
    setSending(null)
    await onChanged()
  }

  async function remove(fileId: string) {
    setError('')
    const res = await fetch(`${api}/ficheiros/${fileId}`, { method: 'DELETE' }).catch(() => null)
    if (!res?.ok) setError((await res?.json().catch(() => null))?.error ?? 'Sem ligação. Tente de novo.')
    setRemoving('')
    await onChanged()
  }

  const ready = files.filter((f) => f.ready)
  return (
    <div className="space-y-3">
      {ready.length > 0 && (
        <ul className="divide-y divide-vn-border rounded-2xl border border-vn-border">
          {ready.map((f) => (
            <li key={f.id} className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
              <FileText className="w-5 h-5 text-vn-accent flex-shrink-0" aria-hidden />
              <a href={`/api/membros/ficheiros/${f.id}`} className="min-w-0 flex-1 basis-40 font-medium text-vn-text break-words hover:text-vn-accent">{f.name}</a>
              <span className="text-vn-muted">{sizeLabel(f.size)}</span>
              {removing === f.id
                ? (
                  <span className="flex gap-2">
                    <Button type="button" size="sm" onClick={() => remove(f.id)}>Apagar mesmo</Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setRemoving('')}>Voltar</Button>
                  </span>
                )
                : <Button type="button" size="sm" variant="ghost" aria-label={`Apagar ${f.name}`} onClick={() => setRemoving(f.id)}>Apagar</Button>}
            </li>
          ))}
        </ul>
      )}
      {sending ? (
        <div role="status" className="rounded-2xl border border-vn-border p-4 text-sm">
          <p className="flex items-center gap-2 text-vn-text"><Loader2 className="w-4 h-4 animate-spin flex-shrink-0" aria-hidden /><span className="min-w-0 break-words">A carregar {sending.name}, {sending.percent}%</span></p>
          <progress value={sending.percent} max={100} className="vn-progress mt-3" aria-label="Quanto já carregou" />
          <p className="text-vn-muted mt-2">Não feche esta página até acabar.</p>
        </div>
      ) : enabled ? (
        <div>
          <label htmlFor={id} className="vn-btn-soft cursor-pointer focus-within:ring-2 focus-within:ring-orange-500">
            <Upload className="w-4 h-4" aria-hidden />Carregar ficheiro
            <input id={id} type="file" multiple accept={FILE_TYPES.map((t) => `.${t}`).join(',')} className="sr-only" onChange={(e) => { void add(e.target.files).finally(() => { e.target.value = '' }) }} />
          </label>
          <p className="text-sm text-vn-muted mt-2">PDF, Word, Excel, PowerPoint, EPUB, ZIP, MP3, imagens ou texto, até 500 MB cada.</p>
        </div>
      ) : <p className="text-sm text-vn-muted">Ainda não é possível carregar ficheiros. Falta escolher onde ficam guardados no servidor.</p>}
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300 break-words">{error}</p>}
    </div>
  )
}
