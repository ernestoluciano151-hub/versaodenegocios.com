import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/lib/admin-auth'
import { AffiliateStatus, CommissionType, type Prisma } from '@prisma/client'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requirePermission('canViewFinancial', req)
  if (authError) return authError

  const { id } = await params

  const affiliate = await prisma.affiliate.findUnique({
    where: { id },
    include: {
      customer: { select: { name: true, email: true, phone: true } },
      commissions: { orderBy: { createdAt: 'desc' }, take: 20 },
      clicks: { orderBy: { createdAt: 'desc' }, take: 10 },
      links: { where: { active: true } },
      payoutRequests: { orderBy: { createdAt: 'desc' }, take: 10 },
      _count: { select: { commissions: true, clicks: true, referrals: true } },
    },
  })

  if (!affiliate) {
    return NextResponse.json({ error: 'Afiliado não encontrado.' }, { status: 404 })
  }

  return NextResponse.json(affiliate)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error: authError } = await requirePermission('canViewFinancial', req)
  if (authError) return authError

  const { id } = await params
  const body = await req.json()

  const data: Prisma.AffiliateUpdateInput = {}
  if (body.status !== undefined) {
    if (!Object.hasOwn(AffiliateStatus, body.status)) return NextResponse.json({ error: 'Estado desconhecido.' }, { status: 400 })
    data.status = body.status
  }
  if (body.commissionType !== undefined) {
    if (!Object.hasOwn(CommissionType, body.commissionType)) return NextResponse.json({ error: 'Tipo de comissão desconhecido.' }, { status: 400 })
    data.commissionType = body.commissionType
  }
  if (body.commissionRate !== undefined) {
    const rate = Number(body.commissionRate)
    if (!Number.isFinite(rate) || rate < 0) return NextResponse.json({ error: 'A comissão não está certa.' }, { status: 400 })
    data.commissionRate = rate
  }
  if (body.cookieDays !== undefined) {
    const days = Number(body.cookieDays)
    if (!Number.isInteger(days) || days < 1 || days > 365) return NextResponse.json({ error: 'Os dias têm de ficar entre 1 e 365.' }, { status: 400 })
    data.cookieDays = days
  }
  if (body.notes !== undefined) data.notes = body.notes

  const before = await prisma.affiliate.findUnique({ where: { id }, select: { status: true } })
  if (!before) return NextResponse.json({ error: 'Afiliado não encontrado.' }, { status: 404 })

  const affiliate = await prisma.affiliate.update({ where: { id }, data })

  if (affiliate.status === 'active' && before.status === 'pending') {
    try {
      await prisma.notification.create({
        data: {
          customerId: affiliate.customerId,
          type: 'affiliate',
          title: 'A sua candidatura foi aprovada',
          message: 'Já é afiliado da VN Commerce. O seu link está pronto a partilhar.',
        },
      })
    } catch (err) { logError(err, 'affiliate:approval-notification') }
  }

  return NextResponse.json(affiliate)
}
