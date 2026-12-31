import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getPaymentProvider } from '@/lib/payments'
import type { PaymentResult } from '@/lib/payments/payment-gateway.interface'
import { alreadyOwned } from '@/lib/courses/access'
import { isDigital } from '@/lib/courses/rules'
import { getCustomerSession } from '@/lib/customer-auth'
import { sendOrderConfirmation, sendAdminNewOrder } from '@/lib/email'
import { awardPurchasePoints } from '@/lib/loyalty'
import { createCommissionForOrder } from '@/lib/affiliate'
import { MAIN_STORE_ID, storeOf } from '@/lib/affiliate/stores'
import { isPartner } from '@/lib/stores/partner'
import { syncEarningsWithOrder } from '@/lib/orders/earnings'
import { notifyStoresOfOrder } from '@/lib/stores/notices'
import { createStoreSales } from '@/lib/stores/sales'
import { addressError, checkoutSchema } from '@/lib/validations'
import { rateLimit } from '@/lib/rate-limit'
import { logError } from '@/lib/logger'
import { getClientIp } from '@/lib/client-ip'
import { formatCurrency } from '@/lib/utils'

// Shipping cost (server-authoritative — never trust the client)
const SHIPPING_COST = 0

class StockError extends Error {}

export async function POST(req: NextRequest) {
  // ── Rate limiting ─────────────────────────────────────────────────────────
  const ip = getClientIp(req.headers) ?? 'unknown'
  const rl = rateLimit(`checkout:${ip}`, 5, 60_000)
  if (!rl.allowed) {
    return NextResponse.json(
      { error: 'Demasiadas tentativas. Aguarde antes de tentar novamente.' },
      {
        status: 429,
        headers: { 'Retry-After': String(Math.ceil((rl.retryAfterMs ?? 60_000) / 1000)) },
      },
    )
  }

  // ── Parse & validate body ─────────────────────────────────────────────────
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Corpo do pedido inválido.' }, { status: 400 })
  }

  const parsed = checkoutSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' },
      { status: 400 },
    )
  }

  const {
    name, email, phone,
    street, city, province, country,
    notes, paymentMethod, couponCode,
    mcxPhone, items, idempotencyKey,
  } = parsed.data

  // ── Método de pagamento tem de estar activo e visível (Configurações → Pagamentos) ──
  // Autoridade única: o que o admin configurar aqui é o que realmente vale —
  // a UI do checkout já esconde/desactiva estas opções, mas isto impede que
  // alguém contorne a UI e submeta directamente um método "Em Breve"/inactivo.
  const paymentMethodConfig = await prisma.paymentMethod.findUnique({
    where: { type: paymentMethod },
    select: { status: true, showInStore: true },
  }).catch(() => null)
  if (paymentMethodConfig && (paymentMethodConfig.status !== 'active' || !paymentMethodConfig.showInStore)) {
    return NextResponse.json(
      { error: 'Este método de pagamento não está disponível de momento. Escolha outro método.' },
      { status: 400 },
    )
  }

  // ── Idempotency check (DB-backed — works across all serverless instances) ──
  if (idempotencyKey) {
    const existing = await prisma.order.findUnique({
      where: { idempotencyKey },
      select: { id: true, total: true },
    })
    if (existing) {
      return NextResponse.json(
        { orderId: existing.id, total: Number(existing.total), duplicate: true },
        { status: 200 },
      )
    }
  }

  // ── Fetch products & calculate totals SERVER-SIDE ─────────────────────────
  const productIds = items.map((i) => i.productId)
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, active: true, visibility: 'visible', deletedAt: null },
    select: { id: true, name: true, price: true, salePrice: true, stock: true, kind: true, storeId: true, store: { select: { name: true } } },
  })

  const productMap = Object.fromEntries(products.map((p) => [p.id, p]))

  // Validate stock & build verified items
  for (const item of items) {
    const product = productMap[item.productId]
    if (!product) {
      return NextResponse.json(
        { error: `${item.name ? `"${item.name}"` : 'Um dos produtos'} já não está à venda. Retire-o do carrinho para continuar.` },
        { status: 400 },
      )
    }
    if (product.stock < item.quantity) {
      return NextResponse.json(
        { error: product.stock > 0 ? `Só temos ${product.stock} de "${product.name}". Ajuste a quantidade no carrinho.` : `"${product.name}" esgotou. Retire-o do carrinho para continuar.` },
        { status: 400 },
      )
    }
  }

  // ── Cursos e infoprodutos: precisam de conta, e pagam-se antes de abrir ───
  const loggedCustomer = await getCustomerSession(req).catch(() => null)
  const digital = products.filter((p) => isDigital(p.kind))
  const onlyDigital = digital.length === products.length
  if (digital.length > 0) {
    if (!loggedCustomer) {
      return NextResponse.json({ error: 'Para comprar cursos e infoprodutos precisa de entrar na sua conta. É lá que os vai abrir.' }, { status: 401 })
    }
    if (paymentMethod === 'cash_on_delivery') {
      return NextResponse.json({ error: 'Os cursos e infoprodutos pagam-se antes de abrir. Escolha outra forma de pagar.' }, { status: 400 })
    }
    if (items.some((i) => i.quantity > 1 && isDigital(productMap[i.productId].kind)) || new Set(productIds).size !== productIds.length) {
      return NextResponse.json({ error: 'De cada curso ou infoproduto só precisa de comprar um.' }, { status: 400 })
    }
    const [owned] = await alreadyOwned(loggedCustomer.id, digital.map((p) => p.id))
    if (owned) {
      return NextResponse.json({ error: `Já tem "${productMap[owned].name}" na sua área de membros. Retire-o do carrinho para continuar.` }, { status: 409 })
    }
  }
  const missingAddress = onlyDigital ? '' : addressError({ street, city, province })
  if (missingAddress) return NextResponse.json({ error: missingAddress }, { status: 400 })

  // Server-authoritative subtotal (ignore client-supplied prices)
  let subtotal = 0
  // Os cupões são da VN Commerce: só descontam nos produtos dela
  let ownSubtotal = 0
  for (const item of items) {
    const product = productMap[item.productId]
    const unitPrice = product.salePrice ? Number(product.salePrice) : Number(product.price)
    subtotal += unitPrice * item.quantity
    if (storeOf(product) === MAIN_STORE_ID) ownSubtotal += unitPrice * item.quantity
  }

  // ── Validate coupon ───────────────────────────────────────────────────────
  let couponDiscount = 0
  let couponId: string | undefined
  if (couponCode) {
    const coupon = await prisma.coupon.findUnique({
      where: { code: couponCode, active: true },
    })
    if (coupon) {
      // Check expiry
      if (coupon.expiresAt && coupon.expiresAt < new Date()) {
        return NextResponse.json({ error: 'Este cupão expirou.' }, { status: 400 })
      }
      // Check usage limit
      if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
        return NextResponse.json({ error: 'Este cupão atingiu o limite de utilizações.' }, { status: 400 })
      }
      if (ownSubtotal === 0) {
        return NextResponse.json({ error: 'Os cupões não descontam nos produtos das lojas parceiras. Retire o cupão para continuar.' }, { status: 400 })
      }
      if (coupon.minOrder && ownSubtotal < Number(coupon.minOrder)) {
        return NextResponse.json({ error: `O cupão ${coupon.code} é para compras a partir de ${formatCurrency(Number(coupon.minOrder))}.` }, { status: 400 })
      }
      const rawDiscount = coupon.type === 'percentage' ? (ownSubtotal * Number(coupon.value)) / 100 : Number(coupon.value)
      couponDiscount = Math.min(ownSubtotal, Math.round(rawDiscount * 100) / 100)
      couponId = coupon.id
    } else {
      return NextResponse.json({ error: 'Cupão inválido ou inativo.' }, { status: 400 })
    }
  }

  const total = Math.max(0, subtotal - couponDiscount + SHIPPING_COST)

  // ── Find existing customer ────────────────────────────────────────────────
  // 1º: sessão iniciada (garante que o pedido aparece na conta do cliente,
  //     mesmo que digite outro email no formulário)
  // 2º: fallback por email digitado
  const existingCustomer = loggedCustomer
    ? { id: loggedCustomer.id }
    : await prisma.customer.findUnique({ where: { email }, select: { id: true } })
  const customerId = existingCustomer?.id

  // O stock nunca é deduzido no checkout, seja qual for o método de pagamento
  // (Multicaixa Express, referência, transferência bancária ou cash on delivery).
  // Só é deduzido quando o admin confirma a ENTREGA (ver PATCH /api/orders/[id]),
  // para que o stock disponível na loja reflicta sempre o stock físico real e
  // não fique "reservado" por pedidos pagos mas ainda não expedidos/cancelados.
  const deductStockNow = false

  // ── Atomic transaction: order + stock + coupon ────────────────────────────
  let order: { id: string }
  try {
    order = await prisma.$transaction(async (tx) => {
      // 1. Re-check stock inside the transaction to prevent race conditions
      for (const item of items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          select: { stock: true, name: true },
        })
        if (!product || product.stock < item.quantity) {
          throw new StockError(`Já não temos quantidade suficiente de "${productMap[item.productId]?.name ?? item.productId}".`)
        }
      }

      // 2. Create order with server-calculated totals
      const newOrder = await tx.order.create({
        data: {
          customerId,
          guestEmail: customerId ? undefined : email,
          guestName: customerId ? undefined : name,
          guestPhone: customerId ? undefined : phone,
          status: 'awaiting_confirmation',
          subtotal,
          discount: couponDiscount,
          shipping: SHIPPING_COST,
          total,
          notes,
          couponCode: couponCode ?? undefined,
          idempotencyKey: idempotencyKey ?? undefined,
          stockDeducted: deductStockNow,
          shippingAddress: onlyDigital ? { name, email, phone } : { name, email, phone, street, city, province, country },
          items: {
            create: items.map((item) => {
              const product = productMap[item.productId]
              const unitPrice = product.salePrice ? Number(product.salePrice) : Number(product.price)
              return {
                productId: item.productId,
                quantity: item.quantity,
                price: unitPrice,
                salePrice: product.salePrice ? Number(product.salePrice) : undefined,
                productSnapshot: {
                  name: product.name,
                  brand: item.brand ?? '',
                  image: item.image ?? '',
                  sku: item.productId,
                },
              }
            }),
          },
        },
      })

      // 2b. Parte de cada loja parceira
      await createStoreSales(tx, newOrder.id, items.map((item) => {
        const product = productMap[item.productId]
        return {
          productId: product.id, name: product.name, storeId: product.storeId, quantity: item.quantity, digital: isDigital(product.kind),
          unitPrice: product.salePrice ? Number(product.salePrice) : Number(product.price),
        }
      }))

      // 3. Decrement stock atomically
      //    (deductStockNow é sempre false — mantido por segurança/clareza,
      //    a dedução real acontece só na entrega, ver PATCH /api/orders/[id])
      if (deductStockNow) {
        for (const item of items) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          })
          await tx.inventoryMovement.create({
            data: {
              productId: item.productId,
              type: 'out',
              quantity: item.quantity,
              reference: `Pedido #${newOrder.id.slice(-8).toUpperCase()}`,
              notes: 'Saída automática: checkout',
            },
          })
        }
      }

      // 4. Update coupon usage atomically
      if (couponId) {
        await tx.coupon.update({
          where: { id: couponId },
          data: { usedCount: { increment: 1 } },
        })
        await tx.couponUsage.create({
          data: { couponId, orderId: newOrder.id, customerId },
        })
      }

      // 5. Update customer stats atomically
      if (customerId) {
        await tx.customer.update({
          where: { id: customerId },
          data: {
            totalSpent: { increment: total },
            ordersCount: { increment: 1 },
          },
        })
      }

      return newOrder
    })
  } catch (err) {
    // Dois cliques ao mesmo tempo: o outro já gravou a encomenda com esta chave
    const existing = idempotencyKey
      ? await prisma.order.findUnique({ where: { idempotencyKey }, select: { id: true, total: true } }).catch(() => null)
      : null
    if (existing) {
      return NextResponse.json({ orderId: existing.id, total: Number(existing.total), duplicate: true })
    }
    logError(err, 'checkout:transaction')
    const message = err instanceof StockError ? err.message : 'Não conseguimos registar a encomenda. Tente de novo.'
    return NextResponse.json({ error: message }, { status: 400 })
  }

  // ── Falha ao iniciar o pagamento ──────────────────────────────────────────
  // Se o pagamento nem sequer arranca (o gateway recusa, está em baixo ou
  // falta configuração), o pedido é cancelado e desfaz-se o que a transacção
  // acima já gravou (uso do cupão e estatísticas do cliente). Fica também um
  // Payment "failed" com o motivo, visível no admin para diagnóstico.
  // Como devolvemos erro, o browser não limpa o carrinho nem conta a
  // "Compra" no Meta/Google Ads, e não seguem emails, pontos nem comissão.
  const orderId = order.id
  const cancelOrderBeforePayment = async (reason: string) => {
    try {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({ where: { id: orderId }, data: { status: 'cancelled' } })
        if (couponId) {
          await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { decrement: 1 } } })
          await tx.couponUsage.deleteMany({ where: { orderId } })
        }
        if (customerId) {
          await tx.customer.update({
            where: { id: customerId },
            data: { totalSpent: { decrement: total }, ordersCount: { decrement: 1 } },
          })
        }
        await tx.payment.create({
          data: {
            orderId,
            customerId,
            paymentMethod,
            amount: total,
            currency: 'AOA',
            paymentStatus: 'failed',
            gatewayResponse: { error: reason.slice(0, 500) },
          },
        })
      })
      await syncEarningsWithOrder(orderId)
    } catch (err) {
      logError(err, 'checkout:cancel-after-payment-failure')
    }
  }

  // ── Process payment (outside transaction — external call) ─────────────────
  let provider: ReturnType<typeof getPaymentProvider>
  try {
    provider = getPaymentProvider(paymentMethod)
  } catch (err) {
    await cancelOrderBeforePayment(err instanceof Error ? err.message : 'Método de pagamento indisponível.')
    return NextResponse.json(
      { error: 'Este método de pagamento não está disponível de momento. Escolha outro método.' },
      { status: 400 },
    )
  }
  let paymentResult: PaymentResult
  try {
    paymentResult = await provider.createPayment({
      orderId: order.id,
      amount: total,
      currency: 'AOA',
      customerName: name,
      customerEmail: email,
      metadata: mcxPhone ? { phoneNumber: mcxPhone } : undefined,
    })
  } catch (err) {
    logError(err, 'checkout:payment')
    await cancelOrderBeforePayment(err instanceof Error ? err.message : String(err))
    const msg = err instanceof Error && err.message.includes('Multicaixa')
      ? err.message
      : 'Falha ao iniciar pagamento. Tente novamente.'
    return NextResponse.json({ error: msg }, { status: 502 })
  }

  // O provider pode também devolver { success: false } sem lançar erro (é o
  // que o adapter da EMIS GPO faz quando não obtém o token de compra).
  if (!paymentResult.success) {
    const reason = paymentResult.error ?? 'O gateway não iniciou o pagamento (sem detalhe).'
    logError(new Error(`Pagamento não iniciado (${paymentMethod}) — pedido ${orderId}: ${reason}`), 'checkout:payment-not-started')
    await cancelOrderBeforePayment(reason)
    return NextResponse.json(
      { error: 'Não foi possível iniciar o pagamento. Tente novamente dentro de alguns minutos ou escolha outro método.' },
      { status: 502 },
    )
  }

  await prisma.payment.create({
    data: {
      orderId: order.id,
      customerId,
      paymentMethod,
      amount: total,
      currency: 'AOA',
      transactionReference: paymentResult.transactionReference,
      paymentStatus: 'pending',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      gatewayResponse: paymentResult.gatewayResponse as any,
    },
  })

  // ── Loyalty points (best-effort) ──────────────────────────────────────────
  if (customerId) {
    try {
      await awardPurchasePoints(customerId, total, order.id)
    } catch { /* loyalty failure must not block the order */ }
  }

  // ── Comissão de afiliado (best-effort) ────────────────────────────────────
  try {
    await createCommissionForOrder(req, { orderId: order.id, customerId, email, items, ownSubtotal, discount: couponDiscount })
  } catch (err) { logError(err, 'checkout:affiliate-commission') }

  // ── Lojas parceiras com produtos nesta encomenda (best-effort) ────────────
  await notifyStoresOfOrder(order.id)

  // ── Emails (best-effort) ──────────────────────────────────────────────────
  try {
    const bankAccounts = paymentMethod === 'bank_transfer'
      ? await prisma.bankAccount.findMany({
          where: { active: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          select: { bankName: true, accountHolder: true, iban: true, accountNumber: true },
        })
      : undefined
    await Promise.all([
      sendOrderConfirmation(email, {
        id: order.id,
        customerName: name,
        total,
        discount: couponDiscount,
        paymentMethod,
        hasAccount: !!customerId,
        bankAccounts,
        digital: onlyDigital ? 'all' : digital.length > 0 ? 'some' : undefined,
        items: items.map((i) => {
          const p = productMap[i.productId]
          const unitPrice = p.salePrice ? Number(p.salePrice) : Number(p.price)
          return { name: p.name, quantity: i.quantity, price: unitPrice, store: isPartner(p.storeId) ? p.store?.name : undefined }
        }),
      }),
      sendAdminNewOrder({ orderId: order.id, customerName: name, total }),
    ])
  } catch (err) { logError(err, 'checkout:send-email') /* email failure must not block the order */ }

  // Dados de referência Multicaixa (método 'reference')
  const gw = paymentResult.gatewayResponse as
    | { entity?: string | null; reference?: string | null; expiresAt?: string | null }
    | undefined

  return NextResponse.json({
    orderId: order.id,
    total,
    transactionReference: paymentResult.transactionReference,
    ...(paymentResult.iframeUrl ? { iframeUrl: paymentResult.iframeUrl } : {}),
    // MCX Express via AppyPay: o cliente tem de aprovar o push na app
    ...(paymentMethod === 'multicaixa_express' ? { awaitApproval: true } : {}),
    // Referência Multicaixa: mostrar entidade + referência ao cliente
    ...(paymentMethod === 'reference'
      ? {
          paymentReference: {
            entity: gw?.entity ?? null,
            reference: gw?.reference ?? null,
            expiresAt: gw?.expiresAt ?? null,
            amount: total,
          },
        }
      : {}),
  })
}
