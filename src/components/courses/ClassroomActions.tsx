'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Award, Check, Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useProgress } from './ClassroomProgress'
import { saveProgress } from './VideoPlayer'

/** Marca a aula como vista e passa à seguinte. */
export function DoneButton({ lessonId, nextHref }: { lessonId: string; nextHref: string | null }) {
  const router = useRouter()
  const progress = useProgress()
  const done = progress.done.has(lessonId)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  async function mark(value: boolean) {
    setBusy(true)
    const ok = await saveProgress({ lessonId, done: value })
    setBusy(false)
    setFailed(!ok)
    if (!ok) return
    progress.mark(lessonId, value)
    if (value && nextHref) router.push(nextHref)
  }

  return (
    <div>
      <Button className="h-11" variant={done ? 'outline' : 'default'} loading={busy} onClick={() => mark(!done)}>
        <Check className="w-4 h-4 mr-1.5" aria-hidden />{done ? 'Já vi. Marcar como por ver' : nextHref ? 'Já vi, passar à seguinte' : 'Já vi esta aula'}
      </Button>
      {failed && <p role="alert" className="text-sm text-red-700 dark:text-red-300 mt-2">Não ficou guardado. Verifique a internet e tente de novo.</p>}
    </div>
  )
}

export function CertificateButton({ productId }: { productId: string }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function issue() {
    setBusy(true)
    try {
      const res = await fetch('/api/membros/certificado', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ productId }) })
      const data = await res.json()
      if (res.ok) router.push(`/certificado/${data.code}`)
      else setError(data.error ?? 'Tente de novo.')
    } catch {
      setError('Sem ligação. Tente de novo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Button className="h-11" loading={busy} onClick={issue}><Award className="w-4 h-4 mr-1.5" aria-hidden />Receber o certificado</Button>
      {error && <p role="alert" className="text-sm text-red-700 dark:text-red-300 mt-2">{error}</p>}
    </div>
  )
}

export function PrintButton() {
  return <button type="button" className="vn-btn" onClick={() => window.print()}><Printer className="w-4 h-4" aria-hidden />Imprimir ou guardar em PDF</button>
}
