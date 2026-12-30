import { NextRequest } from 'next/server'
import { requireStore } from '@/lib/stores'
import { listAffiliations } from '@/lib/stores/affiliations'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error
  return listAffiliations(store.id, req.nextUrl.searchParams.get('estado'))
}
