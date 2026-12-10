import { NextRequest, NextResponse } from 'next/server'
import crypto from 'crypto'
import { prisma } from '@/lib/prisma'
import { logError } from '@/lib/logger'
import { deductStockOnGpoPayment } from '@/lib/orders/stock'
import { getPaymentProvider } from '@/lib/payments'

export const dynamic = 'force-dynamic'

/**
 * Webhook / Callback da EMIS GPO
 *
 * A EMIS envia uma notificação POST quando o estado de um pagamento muda.
 * O endpoint actualiza o Payment e o Order correspondente.
 *
 * URL a configurar no portal EMIS:
 *   https://vncommerce.com/api/webhooks/emis
 *
 * SEGURANÇA — o manual oficial da EMIS ("Manual de Integração – GPO API",
 * secção 2.1.3.2.2) não define nenhum mecanismo de assinatura (HMAC/JWT)
 * para o callback server-to-server do fluxo webframe — ao contrário do
 * fluxo REST/OAuth, aqui não há nada no payload que prove que o pedido veio
 * mesmo da EMIS. Sem protecção, qualquer pessoa que soubesse (ou visse na
 * própria URL do checkout) o orderId de UM pedido seu poderia fazer um
 * POST directo para este endpoint a fingir "pago" e levar o produto sem
 * pagar. Mitigação implementada (dentro do que o fluxo webframe permite):
 *
 *   1. Segredo partilhado na própria callbackUrl — vamos anexar
 *      "?key=EMIS_WEBHOOK_SECRET" ao callbackUrl que enviamos no pedido de
 *      token de compra (ver src/lib/payments/emis-gpo.ts). A EMIS devolve
 *      sempre esse URL exacto, por isso só um POST que conheça o segredo é
 *      aceite. Comparação em tempo constante para evitar timing attacks.
 *   2. Confirmação cruzada do montante — o valor reportado no callback tem
 *      de bater certo com o valor do Payment já criado (com uma margem de
 *      1 cêntimo para arredondamentos), caso contrário é rejeitado.
 *
 * Enquanto EMIS_WEBHOOK_SECRET não estiver configurado em produção, o
 * pedido é aceite na mesma (para não partir pagamentos a meio de uma
 * migração) mas fica registado um aviso — configurar o segredo é
 * obrigatório antes de considerar esta integração pronta para produção.
 */

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  try {
    return crypto.timingSafeEqual(bufA, bufB)
  } catch {
    return false
  }
}

/** Verifica o segredo partilhado enviado como ?key= na própria callbackUrl. */
function verifyWebhookKey(req: NextRequest): { ok: boolean; configured: boolean } {
  const secret = process.env.EMIS_WEBHOOK_SECRET
  if (!secret) return { ok: true, configured: false }
  const provided = req.nextUrl.searchParams.get('key') ?? ''
  return { ok: timingSafeEqualStr(provided, secret), configured: true }
}

interface EmisWebhookPayload {
  // AppyPay / EasyPay
  id?: string
  merchantTransactionId?: string
  responseStatus?: { status?: string; message?: string; successful?: boolean }
  // EMIS legado / genérico
  transactionId?: string
  referenceId?: string
  orderId?: string
  status?: string
  paymentStatus?: string
  amount?: number | string
  currency?: string
  paidAt?: string
  // EMIS GPO directo — objecto "Transaction" (secção 4.1.8 do manual oficial),
  // enviado server-to-server para o callbackUrl indicado no pedido de token
  // de compra (ver src/lib/payments/emis-gpo.ts)
  transactionType?: string
  merchantReferenceNumber?: string
  reference?: { id?: string }
  errorType?: string
  errorCode?: string
  errorMessage?: string
  [key: string]: unknown
}

const paymentSelect = {
  id: true,
  orderId: true,
  paymentStatus: true,
  paymentMethod: true,
  amount: true,
  transactionReference: true,
  gatewayResponse: true,
} as const

/**
 * Encontra o Payment a que a notificação se refere — sempre por igualdade
 * exacta, nunca por "contém" (um código curto podia coincidir com outro
 * pedido e, numa recusa, cancelar o pedido errado).
 *   1. EMIS GPO directa: merchantReferenceNumber = últimos 15 caracteres do
 *      id do pedido (buildReference em emis-gpo.ts) — procurado só entre
 *      pagamentos Multicaixa Express.
 *   2. AppyPay/EasyPay: merchantTransactionId = id do pedido; id = chargeId,
 *      guardado tal e qual em transactionReference.
 */
async function findPaymentForWebhook(transactionRef?: string, merchantRef?: string) {
  if (merchantRef && /^[A-Za-z0-9]{6,15}$/.test(merchantRef)) {
    const byMerchantRef = await prisma.payment.findFirst({
      where: { paymentMethod: 'multicaixa_express', orderId: { endsWith: merchantRef } },
      orderBy: { createdAt: 'desc' },
      select: paymentSelect,
    })
    if (byMerchantRef) return byMerchantRef
  }
  if (transactionRef) {
    return prisma.payment.findFirst({
      where: { OR: [{ transactionReference: transactionRef }, { orderId: transactionRef }] },
      orderBy: { createdAt: 'desc' },
      select: paymentSelect,
    })
  }
  return null
}

/** Converte o montante (número ou texto, ex. "1500.00") — NaN se não vier. */
function parseAmount(raw: unknown): number {
  if (typeof raw === 'number') return raw
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw.trim())
  return NaN
}

// Mapa de status AppyPay/EMIS → status interno
function mapStatus(rawStatus: string): 'pending' | 'paid' | 'failed' | 'cancelled' {
  const s = rawStatus.toUpperCase()
  if (['PAID', 'SUCCESS', 'SUCCESSFUL', 'ACCEPTED', 'CONFIRMED', 'COMPLETED'].includes(s)) return 'paid'
  if (['FAILED', 'DECLINED', 'REJECTED', 'ERROR', 'TIMEOUT'].includes(s)) return 'failed'
  if (['CANCELLED', 'CANCELED', 'EXPIRED'].includes(s)) return 'cancelled'
  return 'pending'
}

export async function POST(req: NextRequest) {
  // Segredo partilhado — ver nota de segurança no topo do ficheiro.
  const keyCheck = verifyWebhookKey(req)
  if (!keyCheck.configured) {
    logError(new Error('EMIS_WEBHOOK_SECRET não configurado — webhook aceite sem verificação.'), 'webhook:emis:unprotected')
  } else if (!keyCheck.ok) {
    logError(new Error('Assinatura/segredo inválido no webhook EMIS.'), 'webhook:emis:invalid-key')
    return NextResponse.json({ error: 'Não autorizado.' }, { status: 401 })
  }

  let payload: EmisWebhookPayload
  try {
    payload = (await req.json()) as EmisWebhookPayload
  } catch {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 })
  }

  // AppyPay: merchantTransactionId = orderId nosso; id = chargeId (transactionReference)
  // EMIS GPO directo: id = id da transacção; reference.id = referência EMIS;
  // merchantReferenceNumber = a nossa própria referência (ver buildReference em emis-gpo.ts)
  const transactionRef =
    payload.merchantTransactionId ??
    payload.id ??
    payload.transactionId ??
    payload.referenceId ??
    payload.reference?.id ??
    payload.orderId
  const merchantRef = payload.merchantReferenceNumber
  // Se a EMIS devolveu erro explícito (errorType/errorCode), a transacção
  // falhou mesmo que o campo "status" não venha preenchido nesse cenário.
  const rawStatus = (payload.errorType || payload.errorCode)
    ? 'FAILED'
    : payload.responseStatus?.status ?? payload.status ?? payload.paymentStatus ??
      (payload.responseStatus?.successful === true ? 'SUCCESS' : 'UNKNOWN')

  if (!transactionRef && !merchantRef) {
    return NextResponse.json({ error: 'transactionId em falta.' }, { status: 400 })
  }

  const internalStatus = mapStatus(rawStatus)

  try {
    const payment = await findPaymentForWebhook(transactionRef, merchantRef)

    if (!payment) {
      // Aceite (pode ser um callback de teste), mas fica SEMPRE registado —
      // um pagamento real sem correspondência não pode passar despercebido.
      logError(
        new Error(`Webhook EMIS sem Payment correspondente — ref=${transactionRef ?? '-'} merchantRef=${merchantRef ?? '-'} status=${rawStatus}`),
        'webhook:emis:payment-not-found'
      )
      return NextResponse.json({ received: true, note: 'Payment not found' })
    }

    // Pagamento já confirmado: qualquer nova notificação (incluindo um "pago"
    // repetido) é ignorada — não volta a mexer no estado do pedido nem no stock.
    if (payment.paymentStatus === 'paid') {
      return NextResponse.json({ received: true, note: 'Already paid' })
    }

    // Confirmação cruzada do montante — segunda camada de defesa mesmo com
    // o segredo correcto (protege contra fuga do segredo ou payload
    // adulterado). Aceita o montante como número ou texto. Na EMIS GPO
    // directa o montante é OBRIGATÓRIO num "pago": se não vier, é rejeitado.
    if (internalStatus === 'paid') {
      const reported = parseAmount(payload.amount)
      const isEmisDirect =
        (payment.gatewayResponse as { provider?: string } | null)?.provider === 'EMIS_GPO_DIRECT' ||
        payload.merchantReferenceNumber !== undefined ||
        payload.transactionType !== undefined
      if (Number.isFinite(reported)) {
        const expected = Number(payment.amount)
        if (Math.abs(reported - expected) > 0.01) {
          logError(
            new Error(`Montante do webhook (${payload.amount}) não coincide com o Payment (${expected}) — orderId ${payment.orderId}`),
            'webhook:emis:amount-mismatch'
          )
          return NextResponse.json({ error: 'Montante não coincide.' }, { status: 400 })
        }
      } else if (isEmisDirect) {
        logError(
          new Error(`Webhook EMIS "pago" sem montante válido (${String(payload.amount)}) — orderId ${payment.orderId}`),
          'webhook:emis:amount-missing'
        )
        return NextResponse.json({ error: 'Montante em falta.' }, { status: 400 })
      }
    }

    // Pagamento por Referência (AppyPay/EasyPay): o webhook da EasyPay não
    // tem assinatura, por isso nunca confiamos no "pago" que vem no corpo —
    // confirmamos sempre directamente na API da AppyPay (server-to-server)
    // antes de marcar o pedido como pago. Se não confirmar, fica pendente.
    if (internalStatus === 'paid' && payment.paymentMethod === 'reference' && payment.transactionReference) {
      try {
        const check = await getPaymentProvider('reference').verifyPayment(payment.transactionReference)
        if (!check.success) {
          logError(new Error(`Webhook "pago" não confirmado na AppyPay — orderId ${payment.orderId}`), 'webhook:appypay:unconfirmed')
          return NextResponse.json({ received: true, note: 'Not confirmed by gateway' })
        }
      } catch (err) {
        logError(err, 'webhook:appypay:verify')
        return NextResponse.json({ error: 'Falha ao confirmar na AppyPay.' }, { status: 502 })
      }
    }

    // Actualizar Payment
    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        paymentStatus: internalStatus,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        gatewayResponse: payload as any,
        ...(internalStatus === 'paid' ? { paymentDate: payload.paidAt ? new Date(payload.paidAt as string) : new Date() } : {}),
      },
    })

    // Actualizar status do pedido
    if (internalStatus === 'paid') {
      // Multicaixa Express (GPO): o pagamento é confirmado instantaneamente
      // pelo push — deduz o stock já aqui (não espera pela entrega, ao
      // contrário de cash on delivery, referência e transferência bancária).
      if (payment.paymentMethod === 'multicaixa_express') {
        await deductStockOnGpoPayment(payment.orderId)
      } else {
        await prisma.order.update({
          where: { id: payment.orderId },
          data: { status: 'processing' },
        })
      }
    } else if (['failed', 'cancelled'].includes(internalStatus)) {
      await prisma.order.update({
        where: { id: payment.orderId },
        data: { status: 'cancelled' },
      })
    }

    return NextResponse.json({ received: true })
  } catch (err) {
    logError(err, 'webhook:emis')
    return NextResponse.json({ error: 'Erro interno.' }, { status: 500 })
  }
}

// Suporte a GET para callback redirect do iFrame (não usado pelo fluxo
// webframe actual — a EMIS confirma sempre via POST server-to-server + o
// cliente fica na nossa página /pagamento/emis. Mantido por
// retrocompatibilidade, mas protegido pelo mesmo segredo do POST, já que
// também está autorizado a alterar o estado de um pagamento.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const orderId = searchParams.get('orderId') ?? ''
  const status = searchParams.get('status') ?? searchParams.get('paymentStatus') ?? 'unknown'
  const ref = searchParams.get('ref') ?? searchParams.get('transactionId') ?? ''

  const internalStatus = mapStatus(status)
  const keyCheck = verifyWebhookKey(req)
  if (!keyCheck.configured) {
    logError(new Error('EMIS_WEBHOOK_SECRET não configurado — callback GET aceite sem verificação.'), 'webhook:emis:unprotected')
  }

  if (orderId && ref && keyCheck.ok) {
    try {
      const payment = await prisma.payment.findFirst({
        where: { orderId },
        select: { id: true, paymentMethod: true },
      })
      if (payment) {
        await prisma.payment.update({
          where: { id: payment.id },
          data: { paymentStatus: internalStatus },
        })
        if (internalStatus === 'paid') {
          if (payment.paymentMethod === 'multicaixa_express') {
            await deductStockOnGpoPayment(orderId)
          } else {
            await prisma.order.update({
              where: { id: orderId },
              data: { status: 'processing' },
            })
          }
        }
      }
    } catch (err) {
      logError(err, 'webhook:emis:callback')
    }
  }

  // Redirecionar para a página de pagamento EMIS com status actualizado
  const redirectUrl = orderId
    ? `/pagamento/emis?orderId=${orderId}&ref=${ref}&status=${internalStatus}`
    : '/'
  return NextResponse.redirect(new URL(redirectUrl, req.url))
}
