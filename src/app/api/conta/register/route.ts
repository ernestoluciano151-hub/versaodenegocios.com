import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/client-ip'
import { logError } from '@/lib/logger'
import { safePath } from '@/lib/safePath'
import { createRegistrationToken, normalizeEmail } from '@/lib/registration'
import { sendAccountExistsEmail, sendConfirmAccountEmail } from '@/lib/email'

const SITE_URL = process.env.NEXTAUTH_URL ?? process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

/**
 * Primeiro passo para criar conta: envia um link para o email indicado. A conta
 * só nasce em /api/conta/register/confirm. A resposta é igual quer o email já
 * tenha conta quer não, para não revelar quem é cliente.
 */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers) ?? 'unknown'
  if (!rateLimit(`register:${ip}`, 5, 10 * 60_000).allowed) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente novamente mais tarde.' }, { status: 429 })
  }

  const body = await req.json().catch(() => ({}))
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : ''
  const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 30) : ''
  const email = normalizeEmail(body.email)
  const next = safePath(typeof body.next === 'string' ? body.next.slice(0, 300) : null)

  if (!name) return NextResponse.json({ error: 'Escreva o seu nome.' }, { status: 400 })
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: 'Este email não parece estar certo.' }, { status: 400 })
  }

  // Impede que alguém encha a caixa de correio de outra pessoa
  if (!rateLimit(`register-email:${email}`, 3, 15 * 60_000).allowed) {
    return NextResponse.json({ error: 'Já enviámos vários emails para este endereço. Espere 15 minutos e tente outra vez.' }, { status: 429 })
  }

  try {
    const existing = await prisma.customer.findUnique({ where: { email }, select: { id: true } })
    if (existing) {
      await sendAccountExistsEmail(email, {
        loginUrl: `${SITE_URL}/conta/login`,
        recoverUrl: `${SITE_URL}/conta/recuperar-password`,
      })
    } else {
      const token = await createRegistrationToken({ name, email, phone: phone || null, next })
      await sendConfirmAccountEmail(email, { confirmUrl: `${SITE_URL}/conta/confirmar?token=${token}` })
    }
  } catch (err) {
    logError(err, 'register:send-email')
    return NextResponse.json({ error: 'Não conseguimos enviar o email. Tente outra vez daqui a pouco.' }, { status: 502 })
  }

  return NextResponse.json({ ok: true })
}
