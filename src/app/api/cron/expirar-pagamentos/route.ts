import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { logError } from '@/lib/logger'
import { cancelUnpaidOrder } from '@/lib/orders/cancel'

export const dynamic = 'force-dynamic'

/**
 * Tarefa automática (Vercel Cron — ver "crons" em vercel.json).
 *
 * Cancela pedidos Multicaixa Express que ficaram sem resposta: o cliente
 * fechou a página, não aprovou na app, ou a EMIS nunca chegou a notificar.
 * O token de compra da EMIS expira ao fim de poucos minutos, por isso um
 * pagamento ainda "pendente" ao fim de 30 minutos já não vai acontecer.
 *
 * Só mexe em pagamentos Multicaixa Express pendentes — referência,
 * transferência bancária e cash on delivery têm prazos próprios e ficam de
 * fora. Se a EMIS ainda assim confirmar mais tarde, o webhook aceita o
 * pagamento, reactiva o pedido e deixa um aviso no log
 * (webhook:emis:paid-after-cancel).
 *
 * Protegido por CRON_SECRET: a Vercel envia "Authorization: Bearer
 * <CRON_SECRET>" em cada execução. Sem o segredo configurado, não corre.
 */

const EXPIRE_AFTER_MINUTES = 30
const BATCH_SIZE = 50

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return crypto.timingSafeEqual(bufA, bufB)
}

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  if (!secret) {
    logError(new Error('CRON_SECRET não configurado — expiração de pagamentos não executada.'), 'cron:expirar-pagamentos')
    return NextResponse.json({ error: 'Não configurado.' }, { status: 500 })
  }
  const auth = req.headers.get('authorization') ?? ''
  if (!timingSafeEqualStr(auth, `Bearer ${secret}`)) {
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  const cutoff = new Date(Date.now() - EXPIRE_AFTER_MINUTES * 60_000)

  const stale = await prisma.payment.findMany({
    where: {
      paymentMethod: 'multicaixa_express',
      paymentStatus: 'pending',
      createdAt: { lt: cutoff },
      order: {
        status: { in: ['awaiting_confirmation', 'confirmed'] },
        stockDeducted: false,
      },
    },
    select: { id: true, orderId: true },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
  })

  let expired = 0
  for (const payment of stale) {
    try {
      // Só passa a "cancelled" se continuar pendente — se o webhook chegou
      // entretanto, este pagamento é deixado em paz.
      const updated = await prisma.payment.updateMany({
        where: { id: payment.id, paymentStatus: 'pending' },
        data: { paymentStatus: 'cancelled' },
      })
      if (updated.count === 0) continue
      if (await cancelUnpaidOrder(payment.orderId)) expired++
    } catch (err) {
      logError(err, 'cron:expirar-pagamentos')
    }
  }

  return NextResponse.json({ checked: stale.length, expired })
}
