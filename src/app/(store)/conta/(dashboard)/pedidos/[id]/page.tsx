export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getCustomerSession } from '@/lib/customer-auth'
import { BankAccounts } from '@/components/store/BankAccounts'
import { validAccess } from '@/lib/courses/access'
import { isDigital, productHref } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'
import { formatCurrency, formatDate } from '@/lib/utils'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/admin/OrderStatusBadge'
import { Badge } from '@/components/ui/badge'
import { PAYMENT_METHOD_LABELS, ORDER_STATUS_LABELS, type OrderStatus, type PaymentStatus, type PaymentMethodType } from '@/types'
import { ArrowLeft, RotateCcw, FileText, MessageCircle, MapPin, Truck, Check } from 'lucide-react'
import { CancelOrderButton } from './CancelOrderButton'

const STEPS = (['awaiting_confirmation', 'confirmed', 'processing', 'shipped', 'delivered'] as const).map((status) => ({ status, label: ORDER_STATUS_LABELS[status] }))
const DIGITAL_STEPS = [{ status: 'awaiting_confirmation', label: 'À espera do pagamento' }, { status: 'delivered', label: 'Pagamento confirmado, acesso aberto' }] as const

export default async function ContaPedidoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getCustomerSession()
  if (!session) redirect('/conta/login')
  const { id } = await params

  const order = await prisma.order.findFirst({
    // Security: only own orders (da conta OU guest com o mesmo email)
    where: { id, OR: [{ customerId: session.id }, { guestEmail: session.email }] },
    include: {
      items: { include: { product: { select: { name: true, slug: true, kind: true, images: true, brand: true } } } },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  })

  if (!order) notFound()

  const digital = order.items.filter((i) => isDigital(i.product.kind))
  // Sem nada para entregar, a encomenda passa de "por pagar" a "entregue"
  const onlyDigital = digital.length === order.items.length
  const cancelled = order.status === 'cancelled' || order.status === 'returned'
  const steps = onlyDigital ? DIGITAL_STEPS : STEPS
  const reached = STEPS.findIndex((s) => s.status === order.status)
  const currentStep = onlyDigital ? (order.status === 'delivered' ? 1 : 0) : reached
  const open = !cancelled && digital.length > 0 && await prisma.courseAccess.count({ where: { customerId: session.id, productId: { in: digital.map((i) => i.productId) }, ...validAccess() } }) > 0
  const waitingTransfer = !cancelled && order.payments[0]?.paymentMethod === 'bank_transfer' && order.payments[0].paymentStatus === 'pending'
  const bankAccounts = waitingTransfer
    ? await prisma.bankAccount.findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, bankName: true, accountHolder: true, iban: true, nib: true, accountNumber: true, swift: true, notes: true },
      })
    : []
  const shipping = order.shippingAddress as Record<string, string>

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/conta/pedidos" className="p-2 rounded-lg hover:bg-vn-hover text-vn-muted">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-vn-text">Encomenda #{order.id.slice(-8).toUpperCase()}</h1>
          <p className="text-sm text-vn-muted mt-0.5">{formatDate(order.createdAt)}</p>
        </div>
      </div>

      <section className="vn-card p-5" aria-label="Estado da encomenda">
        {cancelled ? (
          <p className="flex items-center gap-3 font-semibold text-vn-text">
            <OrderStatusBadge status={order.status as OrderStatus} />
            {order.status === 'cancelled' ? 'Esta encomenda foi cancelada.' : 'Esta encomenda foi devolvida.'}
          </p>
        ) : (
          <ol className={`grid gap-3 sm:gap-0 ${onlyDigital ? 'sm:grid-cols-2' : 'sm:grid-cols-5'}`}>
            {steps.map((step, i) => (
              <li key={step.status} aria-current={i === currentStep ? 'step' : undefined} className="relative flex items-center gap-3 sm:flex-col sm:gap-2 sm:text-center">
                {i > 0 && <span className={`hidden sm:block absolute top-3 right-1/2 w-full h-0.5 ${i <= currentStep ? 'bg-orange-500' : 'bg-vn-border'}`} aria-hidden />}
                <span className={`relative flex w-6 h-6 flex-shrink-0 items-center justify-center rounded-full ${i <= currentStep ? 'bg-orange-500 text-vn-ink' : 'border-2 border-vn-border bg-vn-solid'}`}>
                  {i <= currentStep && <Check className="w-3.5 h-3.5" aria-hidden />}
                </span>
                <span className={`text-sm ${i === currentStep ? 'font-bold text-vn-text' : i < currentStep ? 'text-vn-text' : 'text-vn-muted'}`}>{step.label}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {digital.length > 0 && !cancelled && (
        <section className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-vn-text max-w-xl">{open ? 'O que comprou já está na sua área de membros.' : 'Assim que confirmarmos o pagamento, abrimos o acesso na área de membros e avisamos por email.'}</p>
          {open && <Link href="/membros" className="vn-btn">Abrir a área de membros</Link>}
        </section>
      )}

      {bankAccounts.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-vn-text">Falta fazer a transferência</h2>
          <p className="text-vn-muted mt-1 mb-4">
            Transfira {formatCurrency(Number(order.total))} para uma destas contas e escreva <strong className="text-vn-text">#{order.id.slice(-8).toUpperCase()}</strong> na descrição. Depois envie-nos o comprovativo pelo WhatsApp.
          </p>
          <BankAccounts accounts={bankAccounts} />
        </section>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {/* Products */}
        <div className="md:col-span-2 space-y-4">
          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-5 py-4 border-b border-vn-border">
              <h2 className="font-semibold text-vn-text">Produtos</h2>
            </div>
            <div className="divide-y divide-vn-border">
              {order.items.map((item) => (
                <div key={item.id} className="px-5 py-4 flex items-center gap-4">
                  <div className="w-14 h-14 bg-white rounded-xl border border-vn-border flex-shrink-0 overflow-hidden">
                    {item.product.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.product.images[0]} alt={item.product.name} className="w-full h-full object-contain p-1" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <Link href={productHref(item.product.kind, item.product.slug)} className="text-sm font-medium text-vn-text hover:text-vn-accent line-clamp-2">
                      {item.product.name}
                    </Link>
                    <p className="text-xs text-vn-muted">{item.product.brand}{!isDigital(item.product.kind) && ` · Qtd: ${item.quantity}`}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-semibold">{formatCurrency(Number(item.salePrice ?? item.price) * item.quantity)}</p>
                    <p className="text-xs text-vn-muted">{formatCurrency(Number(item.salePrice ?? item.price))} × {item.quantity}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="px-5 py-4 bg-vn-hover space-y-1.5 text-sm border-t border-vn-border">
              <div className="flex justify-between text-vn-muted"><span>Subtotal</span><span>{formatCurrency(Number(order.subtotal))}</span></div>
              {Number(order.discount) > 0 && <div className="flex justify-between text-green-700 dark:text-green-300"><span>Desconto {order.couponCode && `(${order.couponCode})`}</span><span>-{formatCurrency(Number(order.discount))}</span></div>}
              <div className="flex justify-between font-bold text-vn-text pt-1 border-t border-vn-border text-base"><span>Total</span><span>{formatCurrency(Number(order.total))}</span></div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-start gap-3">
            <Link href="/produtos" className="flex items-center gap-2 px-4 py-2.5 bg-orange-500 text-vn-ink text-sm font-medium rounded-full hover:bg-orange-400 transition-colors">
              <RotateCcw className="w-4 h-4" /> Continuar a comprar
            </Link>
            <Link href="/conta/suporte" className="flex items-center gap-2 px-4 py-2.5 border border-vn-border text-vn-text text-sm font-medium rounded-full hover:bg-vn-hover transition-colors">
              <MessageCircle className="w-4 h-4" /> Pedir ajuda
            </Link>
            {['awaiting_confirmation', 'confirmed'].includes(order.status) && !open && (
              <CancelOrderButton orderId={order.id} createdAt={order.createdAt.toISOString()} />
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Delivery */}
          {!onlyDigital && <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
            <h3 className="font-semibold text-vn-text text-sm mb-3 flex items-center gap-2"><Truck className="w-4 h-4 text-vn-accent" /> Entrega</h3>
            <div className="text-sm text-vn-muted space-y-1">
              <p className="font-medium">{shipping.street}</p>
              <p>{shipping.district && `${shipping.district}, `}{shipping.municipality ?? shipping.city}</p>
              <p>{shipping.province}</p>
              {shipping.reference && <p className="text-xs text-vn-muted">Ref: {shipping.reference}</p>}
            </div>
          </div>}

          {/* Payments */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
            <h3 className="font-semibold text-vn-text text-sm mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-vn-accent" /> Pagamento</h3>
            {order.payments.map((p) => (
              <div key={p.id} className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-vn-muted">Método</span>
                  <Badge variant="secondary" className="text-xs">{PAYMENT_METHOD_LABELS[p.paymentMethod as PaymentMethodType]}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-vn-muted">Estado</span>
                  <PaymentStatusBadge status={p.paymentStatus as PaymentStatus} />
                </div>
                <div className="flex justify-between">
                  <span className="text-vn-muted">Valor</span>
                  <span className="font-bold">{formatCurrency(Number(p.amount))}</span>
                </div>
                {p.paymentDate && (
                  <div className="flex justify-between">
                    <span className="text-vn-muted">Data</span>
                    <span className="text-xs">{formatDate(p.paymentDate)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          {order.notes && (
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
              <h3 className="font-semibold text-vn-text text-sm mb-2">O seu recado</h3>
              <p className="text-sm text-vn-muted">{order.notes}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
