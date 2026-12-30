import { NextRequest, NextResponse } from 'next/server'
import type { AffiliateStatus } from '@prisma/client'
import { MAIN_STORE_ID } from '@/lib/affiliate/stores'
import { requirePermission } from '@/lib/admin-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

const ACTIONS: Record<string, { from: AffiliateStatus[]; to: AffiliateStatus; needsReason: boolean }> = {
  aprovar: { from: ['pending', 'inactive', 'suspended'], to: 'active', needsReason: false },
  recusar: { from: ['pending'], to: 'inactive', needsReason: true },
  suspender: { from: ['active'], to: 'suspended', needsReason: true },
}

/** O lojista responde a um pedido de afiliação ou suspende um afiliado. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const { id } = await params
  const body = await req.json().catch(() => null) as { action?: unknown; reason?: unknown } | null
  const name = typeof body?.action === 'string' ? body.action : ''
  const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 300) : ''
  if (!action) return NextResponse.json({ error: 'Escolha aprovar, recusar ou suspender.' }, { status: 400 })
  if (action.needsReason && !reason) {
    return NextResponse.json({ error: 'Escreva o motivo, para o afiliado saber porquê.' }, { status: 400 })
  }

  const { count } = await prisma.affiliateStore.updateMany({
    where: { id, storeId: MAIN_STORE_ID, status: { in: action.from } },
    data: { status: action.to, reason: reason || null, decidedAt: new Date(), decidedBy: session.user.name || session.user.email },
  })
  if (count === 0) return NextResponse.json({ error: 'Este pedido já foi tratado. Actualize a lista.' }, { status: 409 })

  try {
    const { store, affiliate } = await prisma.affiliateStore.findUniqueOrThrow({
      where: { id },
      include: { store: { select: { name: true } }, affiliate: { select: { customerId: true } } },
    })
    const texts: Record<string, { title: string; message: string }> = {
      aprovar: { title: `A ${store.name} aprovou a sua afiliação`, message: 'Já pode partilhar os produtos e ganhar comissão.' },
      recusar: { title: `A ${store.name} não aceitou o seu pedido`, message: `Motivo: ${reason}` },
      suspender: { title: `A ${store.name} suspendeu a sua afiliação`, message: `Motivo: ${reason}` },
    }
    await prisma.$transaction([
      prisma.notification.create({ data: { customerId: affiliate.customerId, type: 'affiliate', ...texts[name] } }),
      prisma.auditLog.create({
        data: { userId: session.user.id, action: `AFFILIATION_${action.to.toUpperCase()}`, entity: 'AffiliateStore', entityId: id, newData: { reason } },
      }),
    ])
  } catch (err) { logError(err, 'affiliation:decision') }

  return NextResponse.json({ ok: true })
}
