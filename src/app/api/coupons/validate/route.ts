import { NextRequest, NextResponse } from 'next/server'
import { MAIN_STORE_ID, pricesOf, productsOfStore } from '@/lib/affiliate/stores'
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

  const body = await req.json().catch(() => null) as { code?: unknown; items?: unknown } | null
  const code = body?.code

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

  // Os cupões são da VN Commerce: só descontam nos produtos dela
  const items = (Array.isArray(body?.items) ? body.items.slice(0, 200) : []) as { productId?: unknown; quantity?: unknown }[]
  const products = await prisma.product.findMany({
    where: { AND: [{ id: { in: items.map((i) => String(i?.productId)) } }, productsOfStore(MAIN_STORE_ID)] },
    select: { id: true, price: true, salePrice: true, purchasePrice: true },
  })
  const subtotal = products.reduce((sum, p) => {
    const quantity = Number(items.find((i) => i?.productId === p.id)?.quantity)
    return sum + (quantity > 0 ? pricesOf(p).price * quantity : 0)
  }, 0)
  if (subtotal === 0) {
    return NextResponse.json({ error: 'Os cupões não descontam nos produtos das lojas parceiras.' }, { status: 400 })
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
