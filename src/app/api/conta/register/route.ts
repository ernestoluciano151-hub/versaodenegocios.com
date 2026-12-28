import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { hashPassword } from '@/lib/password'
import { rateLimit } from '@/lib/rate-limit'
import { getClientIp } from '@/lib/client-ip'

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers) ?? 'unknown'
  const rl = rateLimit(`register:${ip}`, 5, 10 * 60_000) // 5 attempts per 10 min
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente novamente mais tarde.' }, { status: 429 })
  }

  const { name, email, phone, password } = await req.json()
  if (!name || !email || !password) return NextResponse.json({ error: 'Nome, email e palavra-passe obrigatórios' }, { status: 400 })
  if (password.length < 8) return NextResponse.json({ error: 'Palavra-passe deve ter pelo menos 8 caracteres' }, { status: 400 })

  const existing = await prisma.customer.findUnique({ where: { email } })
  if (existing) return NextResponse.json({ error: 'Email já registado' }, { status: 409 })

  // Hash Argon2id com pepper — nunca armazenamos a password em texto puro
  const hashed = await hashPassword(password)
  const customer = await prisma.customer.create({
    data: { name, email, phone: phone || null, password: hashed },
  })
  return NextResponse.json({ id: customer.id, name: customer.name, email: customer.email }, { status: 201 })
}
