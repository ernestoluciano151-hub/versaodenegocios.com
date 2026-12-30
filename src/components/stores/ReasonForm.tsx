'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Props {
  id: string
  label: string
  button: string
  saving: boolean
  onSubmit: (reason: string) => void
  onCancel: () => void
}

/** Pede o motivo antes de recusar ou suspender. */
export function ReasonForm({ id, label, button, saving, onSubmit, onCancel }: Props) {
  const [reason, setReason] = useState('')
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(reason) }} className="mt-4 rounded-2xl border border-orange-500/40 bg-orange-500/10 p-4 space-y-3">
      <div>
        <label htmlFor={`reason-${id}`} className="text-sm text-vn-text block mb-1">{label}</label>
        <Input id={`reason-${id}`} value={reason} maxLength={300} autoFocus onChange={(e) => setReason(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving || !reason.trim()}>{button}</Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>Voltar</Button>
      </div>
    </form>
  )
}
