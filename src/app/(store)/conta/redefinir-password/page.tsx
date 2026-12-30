'use client'
import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { CircleCheck } from 'lucide-react'
import { AuthShell } from '@/components/store/AuthShell'
import { PasswordInput } from '@/components/store/PasswordInput'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'

function RedefinirForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const token = searchParams.get('token') ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')

  if (!token) {
    return (
      <div className="text-center space-y-3">
        <p className="text-red-700 dark:text-red-300 font-medium">Link inválido.</p>
        <Link href="/conta/recuperar-password" className="text-vn-accent hover:underline text-sm">
          Solicitar novo link
        </Link>
      </div>
    )
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) { setError('As palavras-passe não coincidem.'); return }
    if (password.length < 8) { setError('A palavra-passe deve ter pelo menos 8 caracteres.'); return }
    setLoading(true); setError('')
    try {
      const res = await fetch('/api/conta/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }) })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error ?? 'Erro ao redefinir')
      setDone(true)
      setTimeout(() => router.push('/conta/login'), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="text-center" role="status">
        <CircleCheck className="w-12 h-12 mx-auto mb-3 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <p className="font-semibold text-vn-text">Palavra-passe mudada.</p>
        <p className="text-sm text-vn-muted mt-1">Já pode entrar com a nova. Os aparelhos que estavam ligados à conta ficaram sem acesso.</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-2xl">{error}</div>}
      <div>
        <Label htmlFor="password">Nova palavra-passe</Label>
        <PasswordInput id="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required />
        <p className="text-sm text-vn-muted mt-1">Pelo menos 8 caracteres.</p>
      </div>
      <div>
        <Label htmlFor="confirm">Repita a palavra-passe</Label>
        <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
      </div>
      <Button type="submit" loading={loading} size="lg" className="w-full">Guardar</Button>
    </form>
  )
}

export default function RedefinirPasswordPage() {
  return (
    <AuthShell title="Nova palavra-passe" subtitle="Escolha uma que não use noutros sites.">
      <Suspense fallback={null}>
        <RedefinirForm />
      </Suspense>
    </AuthShell>
  )
}
