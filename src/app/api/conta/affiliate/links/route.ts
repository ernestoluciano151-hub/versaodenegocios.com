import { NextRequest, NextResponse } from 'next/server'
import { requireCustomer } from '@/lib/customer-auth'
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
    select: { id: true, code: true, status: true },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Perfil de afiliado não encontrado.' }, { status: 404 })
  }

  if (affiliate.status !== 'active') {
    return NextResponse.json(
      { error: 'O seu perfil de afiliado ainda não está activo.' },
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
