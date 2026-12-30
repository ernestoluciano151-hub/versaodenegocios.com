'use client'

import { useState } from 'react'
import Image from 'next/image'
import { signIn } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { sessionEndMessage } from '@/components/IdleLogout'
import { useMounted } from '@/lib/useMounted'
import { loginSchema, type LoginFormData } from '@/lib/validations'

export default function AdminLoginPage() {
  const [error, setError] = useState('')
  const mounted = useMounted()
  const notice = mounted ? sessionEndMessage(new URLSearchParams(window.location.search).get('motivo')) : ''

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema) })

  async function onSubmit(data: LoginFormData) {
    setError('')
    const result = await signIn('admin-credentials', {
      email: data.email,
      password: data.password,
      redirect: false })
    if (result?.error) {
      setError('O email ou a palavra-passe não estão certos.')
      return
    }
    // Navegação completa: as páginas guardadas em memória ainda são as de quem não tinha entrado
    window.location.assign('/admin')
  }

  return (
    <div className="vn-canvas flex-1 overflow-y-auto flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <Image src="/logo-vidro.png" className="mx-auto rounded-2xl" alt="VN Commerce" width={64} height={64} />
        <h1 className="text-2xl font-extrabold tracking-tight text-vn-text text-center mt-5 mb-6">Administração</h1>

        <div className="vn-card p-6 sm:p-8">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                {...register('email')}
                error={errors.email?.message}
                className="mt-1"
                autoComplete="username"
              />
            </div>
            <div>
              <Label htmlFor="password">Palavra-passe</Label>
              <Input
                id="password"
                type="password"
                {...register('password')}
                error={errors.password?.message}
                className="mt-1"
                autoComplete="current-password"
              />
            </div>

            {notice && !error && (
              <div role="status" className="bg-orange-500/10 border border-orange-500/30 text-vn-text rounded-2xl p-3 text-sm">{notice}</div>
            )}
            {error && (
              <div className="bg-red-500/10 border border-red-500/30 text-red-700 dark:text-red-300 rounded-2xl p-3 text-sm">
                {error}
              </div>
            )}

            <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
              Entrar
            </Button>
          </form>
        </div>

      </div>
    </div>
  )
}
