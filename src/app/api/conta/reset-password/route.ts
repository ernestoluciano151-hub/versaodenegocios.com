import { NextRequest, NextResponse } from 'next/server'
import { sendPasswordChangedEmail } from '@/lib/email'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { rateLimit } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/client-ip'

export async function POST(req: NextRequest) {
  // Prevent token brute-force (5 attempts per 15 min per IP)
  const ip = getClientIp(req.headers) ?? 'unknown'
  const rl = rateLimit(`reset-pw:${ip}`, 5, 15 * 60_000)
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Aguarde antes de tentar novamente.' }, { status: 429 })
  }

  const { token, password } = await req.json()

  if (!token || !password || password.length < 8) {
    return NextResponse.json({ error: 'Token e palavra-passe (mín. 8 caracteres) obrigatórios' }, { status: 400 })
  }

  const record = await prisma.passwordResetToken.findUnique({ where: { token } })

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Link inválido ou expirado. Solicite um novo.' }, { status: 400 })
  }

  const hashed = await hashPassword(password)

  const [customer] = await prisma.$transaction([
    prisma.customer.update({
      where: { id: record.customerId },
      data: { password: hashed },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ])

  // A palavra-passe já mudou: uma falha no email não pode dar erro ao cliente
  try { await sendPasswordChangedEmail(customer.email, { customerName: customer.name }) }
  catch (err) { logError(err, 'reset-password:email') }

  return NextResponse.json({ message: 'Palavra-passe alterada com sucesso!' })
}
