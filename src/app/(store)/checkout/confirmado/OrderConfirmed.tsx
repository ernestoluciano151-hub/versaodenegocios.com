'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { CircleCheck, MessageCircle } from 'lucide-react'
import { BankAccounts, type BankAccount } from '@/components/store/BankAccounts'
import { WhatsAppContactLink } from '@/components/store/WhatsAppContactLink'
import { readLastOrder } from '@/lib/lastOrder'
import { useMounted } from '@/lib/useMounted'
import { formatCurrency } from '@/lib/utils'
import { useWishlistStore } from '@/store/wishlist'

export function OrderConfirmed({ accounts, whatsappUrl }: { accounts: BankAccount[]; whatsappUrl: string }) {
  const id = useSearchParams().get('pedido') ?? ''
  const mounted = useMounted()
  const signedIn = useWishlistStore((s) => s.signedIn)
  const order = mounted ? readLastOrder(id) : null
  const number = id.slice(-8).toUpperCase()
  const isTransfer = order?.paymentMethod === 'bank_transfer'

  const message = isTransfer
    ? `Olá! Envio o comprovativo da encomenda #${number}.`
    : `Olá! Tenho uma pergunta sobre a encomenda #${number}.`
  const whatsapp = whatsappUrl.includes('wa.me') ? `${whatsappUrl.split('?')[0]}?text=${encodeURIComponent(message)}` : whatsappUrl

  if (!/^[a-z0-9]{10,40}$/i.test(id)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="vn-title mb-6">Não encontrámos essa encomenda</h1>
        <Link href="/produtos" className="vn-btn">Voltar à loja</Link>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 md:py-14">
      <div className="text-center mb-8">
        <CircleCheck className="w-14 h-14 mx-auto mb-4 text-emerald-600 dark:text-emerald-400" aria-hidden />
        <h1 className="text-3xl font-extrabold tracking-tight text-vn-text">Recebemos a sua encomenda</h1>
        <p className="mt-2 text-vn-muted">
          Encomenda <strong className="text-vn-text">#{number}</strong>
          {order && <> no valor de <strong className="text-vn-text">{formatCurrency(order.total)}</strong></>}
        </p>
      </div>

      {isTransfer && accounts.length > 0 && (
        <section className="mb-6">
          <h2 className="vn-title mb-1">Falta fazer a transferência</h2>
          <p className="text-vn-muted mb-4">
            Transfira {order && <strong className="text-vn-text">{formatCurrency(order.total)}</strong>} para uma destas contas e escreva{' '}
            <strong className="text-vn-text">#{number}</strong> na descrição. Depois envie-nos o comprovativo pelo WhatsApp.
          </p>
          <BankAccounts accounts={accounts} />
        </section>
      )}

      <section className="vn-card p-5 sm:p-6 mb-6">
        <h2 className="text-lg font-bold text-vn-text mb-3">O que acontece a seguir</h2>
        <ol className="list-decimal pl-5 space-y-2 text-vn-text marker:text-vn-accent marker:font-bold">
          {isTransfer ? <li>Confirmamos o pagamento assim que recebermos o comprovativo.</li> : <li>Entramos em contacto consigo para confirmar a encomenda.</li>}
          {order?.digital && <li>Com o pagamento confirmado, abrimos o acesso na sua <Link href="/membros" className="font-semibold text-vn-accent hover:underline">área de membros</Link> e avisamos por email.</li>}
          {order?.digital !== 'all' && <li>Combinamos o dia e a hora da entrega em Luanda.</li>}
          {order?.paymentMethod === 'cash_on_delivery' && <li>Paga em dinheiro quando receber.</li>}
        </ol>
        {order && !signedIn && (
          <p className="mt-4 pt-4 border-t border-vn-border text-sm text-vn-muted">
            Quer acompanhar esta encomenda?{' '}
            <Link href="/conta/registar" className="font-semibold text-vn-accent hover:underline">Crie uma conta</Link> com o email {order.email}.
          </p>
        )}
      </section>

      <div className="flex flex-col sm:flex-row gap-3">
        <WhatsAppContactLink href={whatsapp} className="vn-btn flex-1">
          <MessageCircle className="w-4 h-4" aria-hidden />
          {isTransfer ? 'Enviar comprovativo' : 'Falar connosco'}
        </WhatsAppContactLink>
        {signedIn ? (
          <Link href={`/conta/pedidos/${id}`} className="vn-btn-soft flex-1">Ver a encomenda</Link>
        ) : (
          <Link href="/produtos" className="vn-btn-soft flex-1">Continuar a comprar</Link>
        )}
      </div>
    </div>
  )
}
