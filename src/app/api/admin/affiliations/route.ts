import { NextRequest } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { MAIN_STORE_ID } from '@/lib/affiliate/stores'
import { listAffiliations } from '@/lib/stores/affiliations'

export const dynamic = 'force-dynamic'

/** Afiliações da loja principal. `?estado=pendentes|aprovados|fechados` */
export async function GET(req: NextRequest) {
  const { error } = await requirePermission('canViewFinancial', req)
  if (error) return error
  return listAffiliations(MAIN_STORE_ID, req.nextUrl.searchParams.get('estado'))
}
