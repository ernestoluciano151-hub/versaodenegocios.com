'use client'
import { useEffect, useState } from 'react'
import { signIn } from 'next-auth/react'
import { safePath } from '@/lib/safePath'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordInput } from '@/components/store/PasswordInput'

export function ConfirmForm({ token, email }: { token: string; email: string }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // O link é pessoal: sai da barra de endereço para não ficar em capturas nem em estatísticas
  useEffect(() => { window.history.replaceState(null, '', '/conta/confirmar') }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirm) { setError('As duas palavras-passe não são iguais.'); return }
    if (password.length < 8) { setError('A palavra-passe tem de ter pelo menos 8 caracteres.'); return }
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/conta/register/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      const login = await signIn('customer-credentials', { email: data.email, password, redirect: false })
      window.location.assign(login?.error ? '/conta/login' : safePath(data.next))
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Não conseguimos criar a conta. Tente outra vez.')
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-2xl">{error}</div>}
      <p className="text-vn-text break-words">Vai entrar com o email <strong>{email}</strong>.</p>
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <div>
        <Label htmlFor="password">Palavra-passe</Label>
        <PasswordInput id="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} required />
        <p className="text-sm text-vn-muted mt-1">Pelo menos 8 caracteres.</p>
      </div>
      <div>
        <Label htmlFor="confirm">Repita a palavra-passe</Label>
        <PasswordInput id="confirm" autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} required />
      </div>
      <Button type="submit" loading={loading} size="lg" className="w-full">Criar conta</Button>
    </form>
  )
}
