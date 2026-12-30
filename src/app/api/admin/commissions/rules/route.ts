import { NextRequest, NextResponse } from 'next/server'
import { rulesError, type CommissionRules } from '@/lib/affiliate/commission'
import { getMainStore, rulesOf } from '@/lib/affiliate/stores'
import { requirePermission } from '@/lib/admin-auth'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

/** Guarda as regras de comissão da loja e se aceita novos afiliados. */
export async function PUT(req: NextRequest) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error

  const body = await req.json().catch(() => null) as (Partial<Record<keyof CommissionRules, unknown>> & { affiliatesOpen?: unknown }) | null
  const number = (value: unknown) => (typeof value === 'number' ? value : NaN)
  const rules: CommissionRules = {
    minCommission: number(body?.minCommission),
    maxCommission: number(body?.maxCommission),
    maxMarginShare: number(body?.maxMarginShare),
    maxWithoutCost: number(body?.maxWithoutCost),
  }
  const problem = rulesError(rules)
  if (problem) return NextResponse.json({ error: problem }, { status: 400 })

  const store = await getMainStore()
  const affiliatesOpen = typeof body?.affiliatesOpen === 'boolean' ? body.affiliatesOpen : store.affiliatesOpen
  await prisma.store.update({ where: { id: store.id }, data: { ...rules, affiliatesOpen } })
  try {
    await prisma.auditLog.create({
      data: {
        userId: session.user.id, action: 'UPDATE_COMMISSION_RULES', entity: 'Store', entityId: store.id,
        oldData: { ...rulesOf(store), affiliatesOpen: store.affiliatesOpen }, newData: { ...rules, affiliatesOpen },
      },
    })
  } catch (err) { logError(err, 'commission-rules:audit') }

  return NextResponse.json({ ok: true })
}
