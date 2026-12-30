export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getCustomerSession } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'
import { formatCurrency, formatDate } from '@/lib/utils'
import { PaymentStatusBadge } from '@/components/admin/OrderStatusBadge'
import { Badge } from '@/components/ui/badge'
import { PAYMENT_METHOD_LABELS, type PaymentStatus, type PaymentMethodType } from '@/types'
import { CreditCard, CheckCircle2, Clock } from 'lucide-react'

export default async function ContaPagamentosPage() {
  const session = await getCustomerSession()
  if (!session) redirect('/conta/login')

  const payments = await prisma.payment.findMany({
    where: { customerId: session.id },
    include: { order: { select: { id: true, status: true, items: { take: 1, select: { product: { select: { name: true } } } } } } },
    orderBy: { createdAt: 'desc' },
  })

  const totalPaid = payments.filter(p => p.paymentStatus === 'paid').reduce((s, p) => s + Number(p.amount), 0)
  const pending = payments.filter(p => ['pending', 'awaiting_delivery'].includes(p.paymentStatus))

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-vn-text">Pagamentos</h1>
        <p className="text-vn-muted text-sm mt-1">Tudo o que pagou ou tem por pagar.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
          <CheckCircle2 className="w-5 h-5 text-green-700 dark:text-green-300 mb-1" />
          <p className="text-2xl font-bold text-vn-text">{formatCurrency(totalPaid)}</p>
          <p className="text-xs text-vn-muted">Total pago</p>
        </div>
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
          <Clock className="w-5 h-5 text-vn-accent mb-1" />
          <p className="text-2xl font-bold text-vn-accent">{pending.length}</p>
          <p className="text-xs text-vn-muted">Pendentes</p>
        </div>
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
          <CreditCard className="w-5 h-5 text-vn-muted mb-1" />
          <p className="text-2xl font-bold text-vn-text">{payments.length}</p>
          <p className="text-xs text-vn-muted">Pagamentos</p>
        </div>
      </div>

      {/* History */}
      <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
        <div className="px-5 py-4 border-b border-vn-border">
          <h2 className="font-semibold text-vn-text">Histórico</h2>
        </div>
        {payments.length === 0 ? (
          <div className="text-center py-12 text-vn-muted text-sm">Nenhum pagamento registado</div>
        ) : (
          <div className="divide-y divide-vn-border">
            {payments.map((p) => (
              <div key={p.id} className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Link href={`/conta/pedidos/${p.orderId}`} className="font-mono text-xs text-vn-accent hover:underline">
                      #{p.orderId.slice(-8).toUpperCase()}
                    </Link>
                    <Badge variant="secondary" className="text-xs">
                      {PAYMENT_METHOD_LABELS[p.paymentMethod as PaymentMethodType]}
                    </Badge>
                  </div>
                  <p className="text-xs text-vn-muted">{p.paymentDate ? formatDate(p.paymentDate) : formatDate(p.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <PaymentStatusBadge status={p.paymentStatus as PaymentStatus} />
                  <span className="font-bold text-vn-text">{formatCurrency(Number(p.amount))}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
