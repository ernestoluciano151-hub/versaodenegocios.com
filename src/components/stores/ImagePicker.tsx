'use client'

import { useState } from 'react'
import Image from 'next/image'
import { ImagePlus, Loader2, X } from 'lucide-react'

interface Props {
  id: string
  images: string[]
  max: number
  onChange: (images: string[]) => void
  onError: (message: string) => void
  /** Rota que recebe o ficheiro */
  api?: string
  /** Capa de um curso: larga e a preencher o quadro */
  wide?: boolean
}

async function upload(api: string, file: File): Promise<string> {
  const body = new FormData()
  body.append('file', file)
  const res = await fetch(api, { method: 'POST', body })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new Error(data?.error ?? 'Não conseguimos carregar a fotografia. Tente de novo.')
  return data.url
}

/** Carrega fotografias, uma a uma, e deixa escolher qual é a principal. */
export function ImagePicker({ id, images, max, onChange, onError, api = '/api/conta/loja/upload', wide }: Props) {
  const [busy, setBusy] = useState(false)

  async function add(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    onError('')
    let list = images
    try {
      for (const file of Array.from(files).slice(0, max - images.length)) {
        list = [...list, await upload(api, file)]
        onChange(list)
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Sem ligação. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  const size = wide ? 'w-56 aspect-video' : 'w-24 h-24'
  return (
    <ul className="flex flex-wrap gap-3">
      {images.map((url, i) => (
        <li key={url} className={wide ? 'w-56' : 'w-24'}>
          <span className={`relative block ${size} rounded-2xl bg-white border border-vn-border overflow-hidden`}>
            <Image src={url} alt={`Fotografia ${i + 1}`} fill sizes={wide ? '224px' : '96px'} className={wide ? 'object-cover' : 'object-contain p-1'} />
            <button type="button" disabled={busy} onClick={() => onChange(images.filter((u) => u !== url))} aria-label={`Tirar a fotografia ${i + 1}`} className="absolute top-1 right-1 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center">
              <X className="w-4 h-4" aria-hidden />
            </button>
          </span>
          {max > 1 && (i === 0
            ? <span className="block text-center text-xs text-vn-muted mt-1">Principal</span>
            : <button type="button" disabled={busy} onClick={() => onChange([url, ...images.filter((u) => u !== url)])} className="block w-full text-center text-xs font-medium text-vn-accent mt-1 hover:underline">Pôr primeiro</button>)}
        </li>
      ))}
      {images.length < max && (
        <li>
          <label htmlFor={id} className={`${size} rounded-2xl border-2 border-dashed border-vn-border hover:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500 flex flex-col items-center justify-center gap-1 text-xs text-vn-muted cursor-pointer`}>
            {busy ? <Loader2 className="w-5 h-5 animate-spin" aria-hidden /> : <ImagePlus className="w-5 h-5" aria-hidden />}
            {busy ? 'A carregar' : 'Carregar'}
            <input id={id} type="file" accept="image/jpeg,image/png,image/webp" multiple={max > 1} disabled={busy} className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = '' }} />
          </label>
        </li>
      )}
    </ul>
  )
}
