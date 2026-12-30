import { NextRequest } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { MAIN_STORE_ID } from '@/lib/affiliate/stores'
import { decideAffiliation } from '@/lib/stores/affiliations'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, session } = await requirePermission('canViewFinancial', req)
  if (error) return error
  return decideAffiliation(MAIN_STORE_ID, (await params).id, await req.json().catch(() => null), { userId: session.user.id, name: session.user.name || session.user.email || '' })
}
