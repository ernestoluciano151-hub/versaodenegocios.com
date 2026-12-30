import { randomInt } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { isBlocked } from '@/lib/affiliate/stores'
import { requireCustomer } from '@/lib/customer-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Depois de uma recusa, quanto tempo esperar para pedir outra vez */
const RETRY_DAYS = 30

// Sem letras e números que se confundem (0/O, 1/I)
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('')

async function getOrCreateProfile(customerId: string) {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'
  for (let attempt = 0; ; attempt++) {
    const existing = await prisma.affiliate.findUnique({ where: { customerId }, select: { id: true, status: true } })
    if (existing) return existing
    const code = newCode()
    try {
      // Quem aprova é cada lojista; o perfil em si fica logo criado
      return await prisma.affiliate.create({
        data: { customerId, code, link: `${baseUrl}?ref=${code}`, status: 'active' },
        select: { id: true, status: true },
      })
    } catch (err) {
      // Código repetido ou dois pedidos ao mesmo tempo: tenta de novo
      const duplicate = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002'
      if (!duplicate || attempt >= 5) throw err
    }
  }
}

/** Pede afiliação a um lojista. */
export async function POST(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error

  const body = await req.json().catch(() => null) as { storeId?: unknown; message?: unknown } | null
  const storeId = typeof body?.storeId === 'string' ? body.storeId : ''
  const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 500) : ''

  const store = await prisma.store.findUnique({ where: { id: storeId } })
  if (!store?.active) return NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 })

  if (!store.affiliatesOpen) return NextResponse.json({ error: 'Esta loja não está a aceitar afiliados neste momento.' }, { status: 403 })

  const profile = await getOrCreateProfile(customer.id)
  if (isBlocked(profile.status)) {
    return NextResponse.json({ error: 'A sua conta de afiliado está suspensa. Fale connosco pela Ajuda.' }, { status: 403 })
  }

  const key = { affiliateId_storeId: { affiliateId: profile.id, storeId } }
  const current = await prisma.affiliateStore.findUnique({ where: key })
  if (current?.status === 'pending') return NextResponse.json({ error: 'O seu pedido já foi enviado.' }, { status: 409 })
  if (current?.status === 'active') return NextResponse.json({ error: 'Já é afiliado desta loja.' }, { status: 409 })
  if (current?.status === 'suspended') return NextResponse.json({ error: 'Esta loja suspendeu a sua afiliação.' }, { status: 403 })
  if (current?.decidedAt && Date.now() - current.decidedAt.getTime() < RETRY_DAYS * 86_400_000) {
    return NextResponse.json({ error: `Pode voltar a pedir ${RETRY_DAYS} dias depois da resposta.` }, { status: 403 })
  }

  const data = { status: 'pending' as const, message: message || null, reason: null, decidedAt: null, decidedBy: null }
  try {
    if (current) await prisma.affiliateStore.update({ where: key, data })
    else await prisma.affiliateStore.create({ data: { affiliateId: profile.id, storeId, ...data } })
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return NextResponse.json({ error: 'O seu pedido já foi enviado.' }, { status: 409 })
    }
    throw err
  }

  try {
    await prisma.notification.create({
      data: {
        type: 'affiliate',
        title: 'Novo pedido de afiliação',
        message: `${customer.name} quer vender os produtos da ${store.name}.`,
        data: { route: '/admin/afiliados' },
      },
    })
  } catch (err) { logError(err, 'affiliation:notification') }

  return NextResponse.json({ ok: true }, { status: 201 })
}
