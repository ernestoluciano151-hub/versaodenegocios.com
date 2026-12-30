import { NextRequest } from 'next/server'
import { requireStore } from '@/lib/stores'
import { listCommissions, saveCommissions } from '@/lib/stores/commissions'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error
  return listCommissions(store)
}

export async function PATCH(req: NextRequest) {
  const { error, store, customer } = await requireStore(req)
  if (error) return error
  return saveCommissions(store, await req.json().catch(() => null), { userId: null, name: customer.name })
}
