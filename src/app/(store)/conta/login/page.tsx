'use client'
import { useState, Suspense } from 'react'
import { signIn } from 'next-auth/react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { sessionEndMessage } from '@/components/IdleLogout'
import { safePath } from '@/lib/safePath'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AuthShell } from '@/components/store/AuthShell'
import { PasswordInput } from '@/components/store/PasswordInput'
import { SocialLoginButtons } from '@/components/store/SocialLoginButtons'

function LoginForm() {
  const searchParams = useSearchParams()
  const callbackUrl = safePath(searchParams.get('callbackUrl'))
  const notice = sessionEndMessage(searchParams.get('motivo'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    const res = await signIn('customer-credentials', { email, password, redirect: false })
    if (res?.error) {
      setError('O email ou a palavra-passe não estão certos.')
      setLoading(false)
    } else {
      // Navegação completa: as páginas guardadas em memória ainda são as de quem não tinha entrado
      window.location.assign(callbackUrl)
    }
  }

  const registerHref = callbackUrl === '/conta' ? '/conta/registar' : `/conta/registar?callbackUrl=${encodeURIComponent(callbackUrl)}`

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-4">
        {notice && !error && <div role="status" className="bg-orange-500/10 border border-orange-500/30 text-vn-text text-sm px-4 py-3 rounded-2xl">{notice}</div>}
        {error && <div role="alert" className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 text-sm px-4 py-3 rounded-2xl">{error}</div>}
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required className="mt-1.5" />
        </div>
        <div>
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">Palavra-passe</Label>
            <Link href="/conta/recuperar-password" className="text-sm font-semibold text-vn-accent hover:underline">Esqueceu-se?</Link>
          </div>
          <PasswordInput id="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required />
        </div>
        <Button type="submit" loading={loading} size="lg" className="w-full">Entrar</Button>
      </form>

      <div className="mt-6">
        <SocialLoginButtons callbackUrl={callbackUrl} />
      </div>

      <p className="mt-6 pt-6 border-t border-vn-border text-center text-sm text-vn-muted">
        Ainda não tem conta?{' '}
        <Link href={registerHref} className="font-semibold text-vn-accent hover:underline">Criar conta</Link>
      </p>
    </>
  )
}

export default function ContaLoginPage() {
  return (
    <AuthShell title="Entrar" subtitle="Veja as suas encomendas e os seus favoritos.">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthShell>
  )
}
