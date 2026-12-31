import { NextRequest, NextResponse } from 'next/server'
import { issueCertificate } from '@/lib/courses/classroom'
import { requireCustomer } from '@/lib/customer-auth'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error
  const body = await req.json().catch(() => null) as { productId?: unknown } | null
  const result = await issueCertificate(customer.id, String(body?.productId))
  return NextResponse.json(result, { status: 'error' in result ? 409 : 200 })
}
