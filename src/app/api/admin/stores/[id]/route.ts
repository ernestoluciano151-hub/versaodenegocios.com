import { NextRequest, NextResponse } from 'next/server'
import type { StoreStatus } from '@prisma/client'
import { requirePermission } from '@/lib/admin-auth'
import { prisma } from '@/lib/prisma'
import { audit, MAX_FEE, PARTNER_STORE, refreshStoreProducts } from '@/lib/stores'
import { notifyStore } from '@/lib/stores/notices'
import { formatRate } from '@/lib/affiliate/commission'

export const dynamic = 'force-dynamic'

const ACTIONS: Record<string, { from: StoreStatus[]; to: StoreStatus; needsReason: boolean }> = {
  aprovar: { from: ['pending', 'rejected', 'suspended'], to: 'active', needsReason: false },
  recusar: { from: ['pending'], to: 'rejected', needsReason: true },
  suspender: { from: ['active'], to: 'suspended', needsReason: true },
}

/** Responde a um pedido de loja, suspende, volta a abrir ou muda a `taxa`. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  const actor = { userId: session.user.id, name: session.user.name || session.user.email || '' }

  const { id } = await params
  const body = await req.json().catch(() => null) as { action?: unknown; reason?: unknown; feeRate?: unknown } | null
  const name = typeof body?.action === 'string' ? body.action : ''
  const store = await prisma.store.findFirst({ where: { AND: [{ id }, PARTNER_STORE] } })
  if (!store) return NextResponse.json({ error: 'Loja não encontrada.' }, { status: 404 })

  const feeRate = body?.feeRate === undefined ? Number(store.feeRate) : typeof body.feeRate === 'number' ? body.feeRate : NaN
  if (!(feeRate >= 0 && feeRate <= MAX_FEE) || Math.round(feeRate * 2) !== feeRate * 2) {
    return NextResponse.json({ error: `A taxa tem de ficar entre 0% e ${MAX_FEE}%, de meio em meio ponto.` }, { status: 400 })
  }

  if (name === 'taxa') {
    await prisma.store.update({ where: { id }, data: { feeRate } })
    await audit(actor, 'UPDATE_STORE_FEE', 'Store', id, { feeRate }, { feeRate: Number(store.feeRate) })
    if (store.status === 'active' && feeRate !== Number(store.feeRate)) {
      await notifyStore(id, {
        title: 'A taxa da sua loja mudou', button: 'Ver a loja',
        message: `Passou de ${formatRate(Number(store.feeRate))} para ${formatRate(feeRate)}. Só conta para encomendas novas.`,
      })
    }
    return NextResponse.json({ ok: true })
  }

  const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 300) : ''
  if (!action) return NextResponse.json({ error: 'Escolha aprovar, recusar, suspender ou mudar a taxa.' }, { status: 400 })
  if (action.needsReason && !reason) return NextResponse.json({ error: 'Escreva o motivo, para o lojista saber porquê.' }, { status: 400 })

  const done = await prisma.$transaction(async (tx) => {
    const { count } = await tx.store.updateMany({
      where: { id, status: { in: action.from } },
      data: {
        status: action.to, active: action.to === 'active', reason: reason || null, decidedAt: new Date(), decidedBy: actor.name,
        ...(action.to === 'active' ? { feeRate } : {}),
      },
    })
    if (count === 0) return false
    await refreshStoreProducts(tx, id)
    return true
  })
  if (!done) return NextResponse.json({ error: 'Este pedido já foi tratado. Actualize a lista.' }, { status: 409 })

  await audit(actor, `STORE_${action.to.toUpperCase()}`, 'Store', id, { reason, feeRate })
  const texts: Record<string, { title: string; message: string }> = {
    aprovar: { title: `A loja ${store.name} está aberta`, message: 'Já pode pôr os seus produtos. Cada um é visto pela nossa equipa antes de ficar à venda.' },
    recusar: { title: 'O seu pedido de loja não foi aceite', message: `Motivo: ${reason} Pode corrigir e pedir outra vez.` },
    suspender: { title: `A loja ${store.name} foi suspensa`, message: `Motivo: ${reason} Os produtos saíram da venda.` },
  }
  await notifyStore(id, { ...texts[name], button: 'Ver a loja' })
  return NextResponse.json({ ok: true })
}
