import { NextRequest, NextResponse } from 'next/server'
import { Prisma } from '@prisma/client'
import { requireCustomer } from '@/lib/customer-auth'
import { ON_SALE } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'
import { audit, DEFAULT_FEE, notify, notOwnedBy, requireStore } from '@/lib/stores'
import { readStoreDetails, storeDetailsError } from '@/lib/stores/details'
import { isOwnImage } from '@/lib/stores/products'
import { slugify } from '@/lib/utils'

export const dynamic = 'force-dynamic'

/** A loja do cliente e o resumo dela. `store` é null para quem ainda não pediu. */
export async function GET(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error

  const store = await prisma.store.findUnique({ where: { ownerId: customer.id }, omit: { decidedBy: true } })
  if (!store) return NextResponse.json({ store: null, feeRate: DEFAULT_FEE })

  const [onSale, inReview, toPrepare, affiliates, awaiting, sales] = await Promise.all([
    prisma.product.count({ where: { storeId: store.id, ...ON_SALE } }),
    prisma.product.count({ where: { storeId: store.id, reviewStatus: 'pending', deletedAt: null } }),
    prisma.storeSale.count({ where: { storeId: store.id, status: 'pending', preparedAt: null, order: { status: { in: ['confirmed', 'processing'] } } } }),
    prisma.affiliateStore.count({ where: { storeId: store.id, status: 'pending' } }),
    prisma.storeSale.aggregate({ where: { storeId: store.id, status: 'pending' }, _sum: { net: true } }),
    prisma.storeSale.count({ where: { storeId: store.id, status: 'approved' } }),
  ])
  return NextResponse.json({
    store,
    feeRate: Number(store.feeRate),
    stats: { onSale, inReview, toPrepare, affiliates, sales, awaitingAmount: Number(awaiting._sum.net ?? 0) },
  })
}

/** Pede para abrir uma loja. Depois de recusado pode corrigir e pedir outra vez. */
export async function POST(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const details = readStoreDetails(body)
  const problem = storeDetailsError(details)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  if (body?.terms !== true) return NextResponse.json({ error: 'Para abrir loja tem de aceitar as condições.' }, { status: 400 })

  const current = await prisma.store.findUnique({ where: { ownerId: customer.id }, select: { id: true, status: true } })
  if (current && current.status !== 'rejected') return NextResponse.json({ error: 'Já tem uma loja ou um pedido à espera.' }, { status: 409 })

  const taken = await prisma.store.findFirst({ where: { name: { equals: details.name, mode: 'insensitive' }, ...notOwnedBy(customer.id) }, select: { id: true } })
  if (taken) return NextResponse.json({ error: 'Já existe uma loja com esse nome. Escolha outro.' }, { status: 409 })

  const data = { ...details, address: details.address || null, status: 'pending' as const, active: false, reason: null, decidedAt: null, decidedBy: null, termsAcceptedAt: new Date() }
  const base = slugify(details.name) || 'loja'
  for (let attempt = 0; ; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`
    try {
      if (current) {
        // Só passa se ainda estiver recusada: dois envios ao mesmo tempo contam uma vez
        const { count } = await prisma.store.updateMany({ where: { id: current.id, status: 'rejected' }, data: { ...data, slug } })
        if (count === 0) return NextResponse.json({ error: 'O seu pedido já foi enviado.' }, { status: 409 })
      } else {
        await prisma.store.create({ data: { ...data, slug, ownerId: customer.id, feeRate: DEFAULT_FEE } })
      }
      break
    } catch (err) {
      if (!(err instanceof Prisma.PrismaClientKnownRequestError) || err.code !== 'P2002' || attempt >= 5) throw err
      const mine = await prisma.store.findUnique({ where: { ownerId: customer.id }, select: { status: true } })
      if (mine && mine.status !== 'rejected') return NextResponse.json({ error: 'O seu pedido já foi enviado.' }, { status: 409 })
    }
  }
  await notify(null, 'store', { title: 'Novo pedido de loja', message: `${customer.name} quer abrir a loja ${details.name}.`, route: '/admin/lojas' })
  return NextResponse.json({ ok: true }, { status: 201 })
}

/** Dados que o lojista muda sozinho. O nome e o NIF ficam como foram aprovados. */
export async function PATCH(req: NextRequest) {
  const { error, store, customer } = await requireStore(req)
  if (error) return error

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const { description, phone, address } = readStoreDetails(body)
  // Quem passa a ter morada pode também vender produtos com entrega
  const onlyDigital = store.onlyDigital && !address
  const problem = storeDetailsError({ name: 'Loja', nif: '000000000', description, phone, address, onlyDigital })
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })
  const logo = typeof body?.logo === 'string' && body.logo ? body.logo : null
  if (logo && !isOwnImage(logo, process.env.CLOUDINARY_CLOUD_NAME)) return NextResponse.json({ error: 'Carregue o logótipo a partir do seu aparelho.' }, { status: 400 })

  await prisma.store.update({ where: { id: store.id }, data: { description, phone, address: address || null, onlyDigital, logo } })
  await audit({ userId: null, name: customer.name }, 'UPDATE_STORE', 'Store', store.id, { description, phone, address, logo })
  return NextResponse.json({ ok: true })
}
