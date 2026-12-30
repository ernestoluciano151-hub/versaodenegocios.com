'use client'
import { useState, Suspense } from 'react'
import { signIn } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { safePath } from '@/lib/safePath'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthShell } from '@/components/store/AuthShell'
import { PasswordInput } from '@/components/store/PasswordInput'
import { SocialLoginButtons } from '@/components/store/SocialLoginButtons'

function RegisterForm() {
  const callbackUrl = safePath(useSearchParams().get('callbackUrl'))
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('As duas palavras-passe não são iguais.'); return }
    if (form.password.length < 8) { setError('A palavra-passe tem de ter pelo menos 8 caracteres.'); return }
    setLoading(true)
    setError('')
    const res = await fetch('/api/conta/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: form.name, email: form.email, phone: form.phone, password: form.password }) })
    if (!res.ok) {
      const data = await res.json()
      setError(data.error ?? 'Erro ao criar conta.')
      setLoading(false)
      return
    }
    // Auto-login after register
    await signIn('customer-credentials', { email: form.email, password: form.password, redirect: false })
    // Navegação completa: as páginas guardadas em memória ainda são as de quem não tinha entrado
    window.location.assign(callbackUrl)
  }

  return (
    <>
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
        <div>
          <Label htmlFor="password">Palavra-passe</Label>
          <PasswordInput id="password" autoComplete="new-password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} required />
          <p className="text-sm text-vn-muted mt-1">Pelo menos 8 caracteres.</p>
        </div>
        <div>
          <Label htmlFor="confirm">Repita a palavra-passe</Label>
          <PasswordInput id="confirm" autoComplete="new-password" value={form.confirm} onChange={e => setForm(f => ({ ...f, confirm: e.target.value }))} required />
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">Criar conta</Button>
      </form>

      <div className="mt-6">
        <SocialLoginButtons callbackUrl={callbackUrl} />
      </div>

      <p className="mt-6 pt-6 border-t border-vn-border text-center text-sm text-vn-muted">
        Já tem conta?{' '}
        <Link href="/conta/login" className="font-semibold text-vn-accent hover:underline">Entrar</Link>
      </p>
    </>
  )
}

export default function ContaRegistarPage() {
  return (
    <AuthShell title="Criar conta" subtitle="Acompanhe as suas encomendas e guarde os seus favoritos.">
      <Suspense fallback={null}>
        <RegisterForm />
      </Suspense>
    </AuthShell>
  )
}
