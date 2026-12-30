'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { signOut } from 'next-auth/react'
import { Button } from '@/components/ui/button'
import { IDLE_LIMIT_MS, type SessionKind } from '@/lib/session-limits'

const LAST_ACTIVITY = 'vn-ultima-actividade'
const WARN_MS = 2 * 60_000
/** De quanto em quanto tempo se diz ao servidor que a pessoa continua cá */
const PING_MS = 4 * 60_000
const EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const

function readLast(): number {
  try { return Number(localStorage.getItem(LAST_ACTIVITY)) || 0 } catch { return 0 }
}
function writeLast(now: number) {
  try { localStorage.setItem(LAST_ACTIVITY, String(now)) } catch { /* sem armazenamento: conta só este separador */ }
}

interface Props {
  kind: SessionKind
  /** Hora a que a sessão acaba mesmo que esteja a ser usada */
  endsAt?: number
  /** Chamado quando a sessão fecha numa página que também se vê sem conta */
  onEnd?: () => void
}

/**
 * Fecha a sessão quando ninguém mexe na loja durante o tempo definido em
 * lib/session-limits.ts. O servidor aplica a mesma regra; isto serve para a
 * página não ficar aberta com dados à vista e para avisar antes de sair.
 */
export function IdleLogout({ kind, endsAt, onEnd }: Props) {
  const [warning, setWarning] = useState(false)
  const last = useRef(0)
  const lastPing = useRef(0)
  const ended = useRef(false)
  const onEndRef = useRef(onEnd)
  useEffect(() => { onEndRef.current = onEnd }, [onEnd])

  const end = useCallback(async (reason: 'inactividade' | 'tempo') => {
    if (ended.current) return
    ended.current = true
    setWarning(false)
    try { await signOut({ redirect: false }) } catch { /* sem rede: o servidor recusa a sessão à mesma */ }
    const path = window.location.pathname
    if (kind === 'admin') window.location.assign(`/admin/login?motivo=${reason}`)
    else if (path.startsWith('/conta')) {
      window.location.assign(`/conta/login?motivo=${reason}&callbackUrl=${encodeURIComponent(path)}`)
    } else onEndRef.current?.()
  }, [kind])

  const ping = useCallback(async () => {
    lastPing.current = Date.now()
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' })
      if (res.ok && !(await res.json())) end('tempo')
    } catch { /* sem rede: tenta na próxima */ }
  }, [end])

  const check = useCallback(() => {
    const now = Date.now()
    if (endsAt && now >= endsAt) { end('tempo'); return false }
    const shared = readLast() // o que os outros separadores registaram; ignora horas no futuro
    const idle = now - Math.max(last.current, shared <= now ? shared : 0)
    if (idle >= IDLE_LIMIT_MS[kind]) { end('inactividade'); return false }
    setWarning(idle >= IDLE_LIMIT_MS[kind] - WARN_MS)
    return true
  }, [end, endsAt, kind])

  const active = useCallback(() => {
    const now = Date.now()
    if (ended.current || now - last.current < 5_000) return
    // Quem volta depois do prazo não reabre a sessão só por mexer no rato
    if (!check()) return
    last.current = now
    writeLast(now)
    setWarning(false)
    if (now - lastPing.current > PING_MS) ping()
  }, [check, ping])

  useEffect(() => {
    const now = Date.now()
    last.current = now
    lastPing.current = now
    writeLast(now)
    const timer = setInterval(check, 15_000)
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    EVENTS.forEach((e) => window.addEventListener(e, active, { passive: true }))
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      EVENTS.forEach((e) => window.removeEventListener(e, active))
    }
  }, [active, check])

  if (!warning) return null
  return (
    <div role="alertdialog" aria-labelledby="idle-title" className="fixed inset-x-4 bottom-24 md:bottom-6 md:left-auto md:right-6 md:w-96 z-[80] vn-card p-5 shadow-2xl">
      <p id="idle-title" className="font-bold text-vn-text">Ainda está aí?</p>
      <p className="text-sm text-vn-muted mt-1">Por segurança, a sua sessão vai fechar dentro de instantes.</p>
      <Button className="mt-4 w-full" onClick={active}>Continuar ligado</Button>
    </div>
  )
}

const REASONS: Record<string, string> = {
  inactividade: 'A sua sessão fechou por falta de actividade. Entre de novo para continuar.',
  tempo: 'A sua sessão chegou ao fim. Entre de novo para continuar.',
}

/** Explica na página de entrada porque é que a sessão fechou. */
export function sessionEndMessage(reason: string | null): string {
  return (reason && REASONS[reason]) || ''
}
