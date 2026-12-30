'use client'

import { useCallback, useEffect, useState } from 'react'
import { useToast } from '@/components/ui/toast'
import type { LoadState } from './PanelState'

/** Carrega uma lista de `url` e envia alterações, com os avisos de erro habituais. */
export function useList<T>(url: string) {
  const { addToast } = useToast()
  const [data, setData] = useState<T | null>(null)
  const [state, setState] = useState<LoadState>('loading')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(String(res.status))
      setData(await res.json())
      setState('ready')
    } catch {
      setState('error')
    }
  }, [url])

  useEffect(() => { void (async () => { await load() })() }, [load])

  /** Devolve true se ficou guardado. Actualiza sempre a lista. */
  async function send(target: string, body: unknown, done: string, method = 'PATCH'): Promise<boolean> {
    setSaving(true)
    try {
      const res = await fetch(target, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      if (res.ok) addToast('success', done)
      else addToast('error', (await res.json().catch(() => null))?.error ?? 'Não conseguimos guardar. Tente de novo.')
      await load()
      return res.ok
    } catch {
      addToast('error', 'Sem ligação. Tente de novo.')
      return false
    } finally {
      setSaving(false)
    }
  }

  return { data, state, saving, send, refresh: load, reload: () => { setState('loading'); void load() }, setLoading: () => setState('loading') }
}
