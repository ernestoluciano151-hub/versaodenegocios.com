import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthShell } from '@/components/store/AuthShell'
import { readRegistrationToken, REGISTRATION_HOURS } from '@/lib/registration'
import { prisma } from '@/lib/prisma'
import { ConfirmForm } from './ConfirmForm'

export const metadata: Metadata = {
  title: 'Confirmar conta',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

export default async function ConfirmarContaPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams
  const data = await readRegistrationToken(token)

  if (!data) {
    return (
      <AuthShell title="Link fora do prazo" subtitle={`Os links para criar conta valem durante ${REGISTRATION_HOURS} horas.`}>
        <Link href="/conta/registar" className="vn-btn w-full">Pedir um link novo</Link>
      </AuthShell>
    )
  }

  const existing = await prisma.customer.findUnique({ where: { email: data.email }, select: { id: true } })
  if (existing) {
    return (
      <AuthShell title="A sua conta já existe" subtitle="Este email já foi confirmado.">
        <Link href="/conta/login" className="vn-btn w-full">Entrar</Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title="Falta só a palavra-passe" subtitle="O seu email está confirmado.">
      <ConfirmForm token={token!} email={data.email} />
    </AuthShell>
  )
}
