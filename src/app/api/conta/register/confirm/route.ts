import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { sendWelcomeEmail } from '@/lib/email'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { rateLimit } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/client-ip'
import { readRegistrationToken } from '@/lib/registration'

/** Segundo passo para criar conta: o link do email prova que a pessoa é a dona do endereço. */
export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers) ?? 'unknown'
  if (!rateLimit(`register-confirm:${ip}`, 10, 15 * 60_000).allowed) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente novamente mais tarde.' }, { status: 429 })
  }

  const { token, password } = await req.json().catch(() => ({}))
  if (typeof password !== 'string' || password.length < 8) {
    return NextResponse.json({ error: 'A palavra-passe tem de ter pelo menos 8 caracteres.' }, { status: 400 })
  }

  const data = await readRegistrationToken(token)
  if (!data) return NextResponse.json({ error: 'Este link já não é válido. Peça um novo.' }, { status: 400 })

  try {
    await prisma.customer.create({
      data: { name: data.name, email: data.email, phone: data.phone, password: await hashPassword(password) },
    })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return NextResponse.json({ error: 'Esta conta já foi criada. Entre com a sua palavra-passe.' }, { status: 409 })
    }
    throw err
  }

  try { await sendWelcomeEmail(data.email, { customerName: data.name }) }
  catch (err) { logError(err, 'register:welcome-email') }

  return NextResponse.json({ email: data.email, next: data.next }, { status: 201 })
}
