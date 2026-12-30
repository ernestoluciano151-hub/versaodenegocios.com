import { NextRequest } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { getMainStore } from '@/lib/affiliate/stores'
import { saveCommissionRules } from '@/lib/stores/commissions'

export const dynamic = 'force-dynamic'

export async function PUT(req: NextRequest) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  return saveCommissionRules(await getMainStore(), await req.json().catch(() => null), { userId: session.user.id, name: session.user.name || session.user.email || '' })
}
