'use client'
import { useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { safePath } from '@/lib/safePath'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthShell } from '@/components/store/AuthShell'
import { SocialLoginButtons } from '@/components/store/SocialLoginButtons'

function RegisterForm() {
  const callbackUrl = safePath(useSearchParams().get('callbackUrl'))
  const [form, setForm] = useState({ name: '', email: '', phone: '' })
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/conta/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, next: callbackUrl }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error)
      setSent(true)
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Não conseguimos enviar o email. Tente outra vez.')
    } finally {
      setLoading(false)
    }
  }

  if (sent) {
    return (
      <AuthShell title="Veja o seu email" subtitle="Falta um passo para criar a conta.">
        <p className="text-vn-text break-words">
          Enviámos uma mensagem para <strong>{form.email}</strong>. Abra o link que lá está e escolha a sua palavra-passe. O link vale durante 24 horas.
        </p>
        <p className="text-sm text-vn-muted mt-3">Se não a encontrar, procure também no spam.</p>
        <button type="button" onClick={() => setSent(false)} className="vn-btn-soft w-full mt-6">Corrigir o email ou enviar outra vez</button>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Criar conta" subtitle="Acompanhe as suas encomendas e guarde os seus favoritos.">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-2xl">{error}</div>}
        <div>
          <Label htmlFor="name">Nome completo</Label>
          <Input id="name" type="text" autoComplete="name" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} required className="mt-1.5" />
        </div>
        <div>
          <Label htmlFor="phone">Telefone (opcional)</Label>
          <Input id="phone" type="tel" autoComplete="tel" value={form.phone} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="923 000 000" className="mt-1.5" />
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">Continuar</Button>
      </form>

      <div className="mt-6">
        <SocialLoginButtons callbackUrl={callbackUrl} />
      </div>

      <p className="mt-6 pt-6 border-t border-vn-border text-center text-sm text-vn-muted">
        Já tem conta?{' '}
        <Link href="/conta/login" className="font-semibold text-vn-accent hover:underline">Entrar</Link>
      </p>
    </AuthShell>
  )
}

export default function ContaRegistarPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  )
}
