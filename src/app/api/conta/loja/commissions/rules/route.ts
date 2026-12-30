import { NextRequest } from 'next/server'
import { requireStore } from '@/lib/stores'
import { saveCommissionRules } from '@/lib/stores/commissions'

export const dynamic = 'force-dynamic'

export async function PUT(req: NextRequest) {
  const { error, store, customer } = await requireStore(req)
  if (error) return error
  return saveCommissionRules(store, await req.json().catch(() => null), { userId: null, name: customer.name })
}
