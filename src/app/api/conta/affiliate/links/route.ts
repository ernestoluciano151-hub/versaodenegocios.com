import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
import { isBlocked } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error: authError, customer } = await requireCustomer(req)
  if (authError) return authError

  const affiliate = await prisma.affiliate.findUnique({
    where: { customerId: customer.id },
    select: { id: true },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Perfil de afiliado não encontrado.' }, { status: 404 })
  }

  const links = await prisma.affiliateLink.findMany({
    where: { affiliateId: affiliate.id },
    orderBy: { createdAt: 'desc' },
  })

  return NextResponse.json(links)
}

export async function POST(req: NextRequest) {
  const { error: authError, customer } = await requireCustomer(req)
  if (authError) return authError

  const body = await req.json()
  const { name, targetType, targetId } = body
  const path = String(body.url ?? '').trim() || '/'

  // Só páginas desta loja: aceita o endereço completo ou só a parte depois do domínio
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'
  const target = URL.canParse(path, baseUrl) ? new URL(path, baseUrl) : null
  if (!name || !target || target.origin !== new URL(baseUrl).origin) {
    return NextResponse.json({ error: 'Escreva um nome e o endereço de uma página desta loja.' }, { status: 400 })
  }

  const affiliate = await prisma.affiliate.findUnique({
    where: { customerId: customer.id },
    select: { id: true, code: true, status: true, _count: { select: { stores: { where: { status: 'active' } } } } },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Perfil de afiliado não encontrado.' }, { status: 404 })
  }

  if (isBlocked(affiliate.status) || affiliate._count.stores === 0) {
    return NextResponse.json(
      { error: 'Precisa da aprovação de um lojista antes de criar links.' },
      { status: 403 }
    )
  }

  target.searchParams.set('ref', affiliate.code)

  const link = await prisma.affiliateLink.create({
    data: {
      affiliateId: affiliate.id,
      name,
      targetType: targetType ?? 'homepage',
      targetId: targetId ?? null,
      url: target.toString(),
      active: true,
    },
  })

  return NextResponse.json(link, { status: 201 })
}
