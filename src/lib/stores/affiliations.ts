import { NextResponse } from 'next/server'
import type { AffiliateStatus } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { audit, notify, type Actor } from '.'

const VIEWS: Record<string, AffiliateStatus[]> = {
  pendentes: ['pending'],
  aprovados: ['active'],
  fechados: ['inactive', 'suspended'],
}

const ACTIONS: Record<string, { from: AffiliateStatus[]; to: AffiliateStatus; needsReason: boolean }> = {
  aprovar: { from: ['pending', 'inactive', 'suspended'], to: 'active', needsReason: false },
  recusar: { from: ['pending'], to: 'inactive', needsReason: true },
  suspender: { from: ['active'], to: 'suspended', needsReason: true },
}

/** Quem quer vender os produtos de uma loja. `view`: pendentes, aprovados ou fechados. */
export async function listAffiliations(storeId: string, view: string | null) {
  const statuses = (view && Object.hasOwn(VIEWS, view) && VIEWS[view]) || VIEWS.pendentes
  const [rows, groups] = await Promise.all([
    prisma.affiliateStore.findMany({
      where: { storeId, status: { in: statuses } },
      include: {
        affiliate: {
          select: {
            id: true, code: true, totalClicks: true,
            customer: { select: { name: true, email: true, phone: true, createdAt: true, ordersCount: true } },
          },
        },
      },
      orderBy: statuses[0] === 'pending' ? { createdAt: 'asc' } : { decidedAt: 'desc' },
      take: 200,
    }),
    prisma.affiliateStore.groupBy({ by: ['status'], where: { storeId }, _count: { _all: true } }),
  ])
  // Vendas e ganhos só desta loja: o que o afiliado faz noutras não lhe diz respeito
  const earned = await prisma.affiliateCommission.groupBy({
    by: ['affiliateId'],
    where: { storeId, status: { in: ['approved', 'paid'] }, affiliateId: { in: rows.map((r) => r.affiliate.id) } },
    _sum: { amount: true }, _count: { _all: true },
  })
  const byAffiliate = new Map(earned.map((e) => [e.affiliateId, e]))
  const count = (list: AffiliateStatus[]) => groups.filter((g) => list.includes(g.status)).reduce((sum, g) => sum + g._count._all, 0)

  return NextResponse.json({
    affiliations: rows.map(({ affiliate: { id, ...affiliate }, ...row }) => ({
      ...row,
      affiliate: { ...affiliate, totalSales: byAffiliate.get(id)?._count._all ?? 0, totalEarned: Number(byAffiliate.get(id)?._sum.amount ?? 0) },
    })),
    counts: { pendentes: count(VIEWS.pendentes), aprovados: count(VIEWS.aprovados), fechados: count(VIEWS.fechados) },
  })
}

/** Responde a um pedido de afiliação ou suspende um afiliado, só dentro da loja indicada. */
export async function decideAffiliation(storeId: string, id: string, input: unknown, actor: Actor) {
  const body = input as { action?: unknown; reason?: unknown } | null
  const name = typeof body?.action === 'string' ? body.action : ''
  const action = Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : null
  const reason = typeof body?.reason === 'string' ? body.reason.trim().slice(0, 300) : ''
  if (!action) return NextResponse.json({ error: 'Escolha aprovar, recusar ou suspender.' }, { status: 400 })
  if (action.needsReason && !reason) {
    return NextResponse.json({ error: 'Escreva o motivo, para o afiliado saber porquê.' }, { status: 400 })
  }

  const { count } = await prisma.affiliateStore.updateMany({
    where: { id, storeId, status: { in: action.from } },
    data: { status: action.to, reason: reason || null, decidedAt: new Date(), decidedBy: actor.name },
  })
  if (count === 0) return NextResponse.json({ error: 'Este pedido já foi tratado. Actualize a lista.' }, { status: 409 })

  const { store, affiliate } = await prisma.affiliateStore.findUniqueOrThrow({
    where: { id },
    include: { store: { select: { name: true } }, affiliate: { select: { customerId: true } } },
  })
  const texts: Record<string, { title: string; message: string }> = {
    aprovar: { title: `A ${store.name} aprovou a sua afiliação`, message: 'Já pode partilhar os produtos e ganhar comissão.' },
    recusar: { title: `A ${store.name} não aceitou o seu pedido`, message: `Motivo: ${reason}` },
    suspender: { title: `A ${store.name} suspendeu a sua afiliação`, message: `Motivo: ${reason}` },
  }
  await notify(affiliate.customerId, 'affiliate', texts[name])
  await audit(actor, `AFFILIATION_${action.to.toUpperCase()}`, 'AffiliateStore', id, { reason })
  return NextResponse.json({ ok: true })
}
