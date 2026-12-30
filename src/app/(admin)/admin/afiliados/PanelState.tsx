'use client'

import { RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'

export type LoadState = 'loading' | 'ready' | 'error'

/** A carregar ou falhou. Com tudo pronto não mostra nada. */
export function PanelState({ state, onRetry }: { state: LoadState; onRetry: () => void }) {
  if (state === 'loading') return <div className="p-10 text-center"><RefreshCw className="w-5 h-5 text-vn-accent animate-spin mx-auto" /></div>
  if (state === 'error') {
    return (
      <div className="p-10 text-center">
        <p className="text-vn-muted text-sm mb-3">Não conseguimos carregar esta lista.</p>
        <Button variant="outline" size="sm" onClick={onRetry}>Tentar de novo</Button>
      </div>
    )
  }
  return null
}
