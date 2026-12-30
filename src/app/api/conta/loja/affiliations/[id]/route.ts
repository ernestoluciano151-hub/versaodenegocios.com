import { NextRequest } from 'next/server'
import { requireStore } from '@/lib/stores'
import { decideAffiliation } from '@/lib/stores/affiliations'

export const dynamic = 'force-dynamic'

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, store, customer } = await requireStore(req)
  if (error) return error
  return decideAffiliation(store.id, (await params).id, await req.json().catch(() => null), { userId: null, name: customer.name })
}
