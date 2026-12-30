import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { AFFILIATE_COOKIE } from '@/lib/affiliate'
import { isBlocked } from '@/lib/affiliate/stores'
import { getClientIp } from '@/lib/client-ip'

export const dynamic = 'force-dynamic'

/**
 * POST /api/affiliate/track — pública.
 *
 * Regista o clique num link de afiliado (?ref=CODE) e define o cookie de
 * atribuição que o checkout lê mais tarde para gerar a comissão. Sem isto,
 * o programa de afiliados nunca gerava cliques nem vendas — o painel admin
 * já lê `clicks`/`commissions`, só nunca havia dados a chegar.
 */
export async function POST(req: NextRequest) {
  let body: { code?: string }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 })
  }

  const code = typeof body.code === 'string' ? body.code.trim().slice(0, 100) : ''
  if (!code) return NextResponse.json({ error: 'code obrigatório' }, { status: 400 })

  // Há códigos antigos com minúsculas: compara sem olhar a isso
  const affiliate = await prisma.affiliate.findFirst({
    where: { code: { equals: code.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } },
    select: { id: true, code: true, status: true, cookieDays: true, _count: { select: { stores: { where: { status: 'active' } } } } },
  }).catch(() => null)

  if (!affiliate || isBlocked(affiliate.status) || affiliate._count.stores === 0) {
    // Código inválido, afiliado bloqueado ou ainda sem nenhum lojista: não regista, não define cookie
    return NextResponse.json({ tracked: false })
  }

  const ip = getClientIp(req.headers)
  const userAgent = req.headers.get('user-agent') ?? null
  const referrer = req.headers.get('referer') ?? null

  await prisma.$transaction([
    prisma.affiliateClick.create({
      data: { affiliateId: affiliate.id, ip, userAgent, referrer },
    }),
    prisma.affiliate.update({
      where: { id: affiliate.id },
      data: { totalClicks: { increment: 1 } },
    }),
  ])

  const res = NextResponse.json({ tracked: true })
  res.cookies.set(AFFILIATE_COOKIE, affiliate.code, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * affiliate.cookieDays,
    path: '/',
  })
  return res
}
