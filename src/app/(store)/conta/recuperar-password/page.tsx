'use client'
import { useState } from 'react'
import Link from 'next/link'
import { AuthShell } from '@/components/store/AuthShell'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function RecuperarPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/conta/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }) })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error ?? 'Erro ao enviar email')
      }
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthShell title="Veja o seu email" subtitle="O link para mudar a palavra-passe vale durante 1 hora.">
        <p className="text-vn-text mb-6">
          Se <strong>{email}</strong> tiver conta na loja, vai receber uma mensagem nossa. Se não a encontrar, procure também no spam.
        </p>
        <Link href="/conta/login" className="vn-btn w-full">Voltar a entrar</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Mudar a palavra-passe" subtitle="Enviamos um link para o seu email.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-2xl">{error}</div>}
        <div>
          <Label htmlFor="email">Email da sua conta</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1.5" />
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">Enviar link</Button>
      </form>
      <Link href="/conta/login" className="block text-center text-sm font-semibold text-vn-accent hover:underline mt-5">Voltar a entrar</Link>
    </AuthShell>
  )
}
