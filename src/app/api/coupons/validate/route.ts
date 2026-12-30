import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'
import { formatCurrency } from '@/lib/utils'
import { getClientIp } from '@/lib/client-ip'

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers) ?? 'unknown'
  const rl = rateLimit(`coupon:${ip}`, 10, 60_000)
  if (!rl.allowed) {
    return NextResponse.json({ error: 'Demasiadas tentativas. Tente novamente em breve.' }, { status: 429 })
  }

  const { code, subtotal } = await req.json()

  if (!code) return NextResponse.json({ error: 'Código obrigatório' }, { status: 400 })

  const coupon = await prisma.coupon.findUnique({ where: { code: String(code).trim().toUpperCase() } })

  if (!coupon || !coupon.active) {
    return NextResponse.json({ error: 'Este cupão não existe ou já não está activo.' }, { status: 404 })
  }

  if (coupon.expiresAt && coupon.expiresAt < new Date()) {
    return NextResponse.json({ error: 'Este cupão já expirou.' }, { status: 400 })
  }

  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    return NextResponse.json({ error: 'Este cupão já atingiu o limite de utilizações.' }, { status: 400 })
  }

  if (coupon.minOrder && Number(subtotal) < Number(coupon.minOrder)) {
    return NextResponse.json({
      error: `Este cupão é para compras a partir de ${formatCurrency(Number(coupon.minOrder))}.`,
    }, { status: 400 })
  }

  const discount =
    coupon.type === 'percentage'
      ? (subtotal * Number(coupon.value)) / 100
      : Math.min(Number(coupon.value), subtotal)

  return NextResponse.json({
    code: coupon.code,
    type: coupon.type,
    value: Number(coupon.value),
    discount: Math.round(discount * 100) / 100,
  })
}
