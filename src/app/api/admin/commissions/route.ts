import { NextRequest } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { getMainStore } from '@/lib/affiliate/stores'
import { listCommissions, saveCommissions } from '@/lib/stores/commissions'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error
  return listCommissions(await getMainStore())
}

export async function PATCH(req: NextRequest) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  return saveCommissions(await getMainStore(), await req.json().catch(() => null), { userId: session.user.id, name: session.user.name || session.user.email || '' })
}
