'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Banknote, Hash, Landmark, Loader2, Smartphone, type LucideIcon } from 'lucide-react'
import { BankAccounts, type BankAccount } from '@/components/store/BankAccounts'
import { saveLastOrder } from '@/lib/lastOrder'
import { useMounted } from '@/lib/useMounted'
import { useCartStore } from '@/store/cart'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { formatCurrency } from '@/lib/utils'
import { checkoutFormSchema, digitalCheckoutFormSchema, type CheckoutFormData } from '@/lib/validations'
import Image from 'next/image'
import { track, toNumber, CURRENCY } from '@/lib/metaPixel'
import { trackPurchaseConversion } from '@/lib/googleAds'

interface PaymentMethodMeta {
  type: string
  name: string
  status: 'active' | 'inactive' | 'maintenance' | 'coming_soon'
  description: string | null
  sortOrder: number
  /** Só vem preenchido para 'multicaixa_express' — ver /api/payment-methods */
  requiresPhone?: boolean
}

const STATUS_BADGE_LABEL: Record<string, string> = {
  coming_soon: 'Em breve',
  maintenance: 'Em manutenção',
  inactive: 'Indisponível',
}

type Method = CheckoutFormData['paymentMethod']

const METHODS: { type: Method; icon: LucideIcon; label: string; text: string }[] = [
  { type: 'cash_on_delivery', icon: Banknote, label: 'Pagar na entrega', text: 'Paga em dinheiro quando receber a encomenda.' },
  { type: 'bank_transfer', icon: Landmark, label: 'Transferência bancária', text: 'Transfere para a nossa conta e envia o comprovativo.' },
  { type: 'multicaixa_express', icon: Smartphone, label: 'Multicaixa Express', text: 'Paga com o telemóvel, na aplicação Multicaixa Express.' },
  { type: 'reference', icon: Hash, label: 'Referência Multicaixa', text: 'Recebe uma referência e paga no Multicaixa ou no banco.' },
]

export default function CheckoutPage() {
  const router = useRouter()
  const { items, getTotals, clearCart, coupon } = useCartStore()
  const mounted = useMounted()
  const [done, setDone] = useState(false)
  const attemptKey = useRef<string | null>(null)
  const checkoutTracked = useRef(false)
  const [loading, setLoading] = useState(false)
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([])
  const [error, setError] = useState('')
  const [paymentMethods, setPaymentMethods] = useState<Record<string, PaymentMethodMeta> | null>(null)
  const totals = getTotals()
  const activeItems = items.filter((i) => !i.savedForLater)
  // Cursos e infoprodutos: precisam de conta e pagam-se antes de abrir
  const hasDigital = activeItems.some((i) => i.kind)
  const onlyDigital = hasDigital && activeItems.every((i) => i.kind)
  const [signedIn, setSignedIn] = useState<boolean | null>(null)

  // Meta Pixel — InitiateCheckout, uma vez ao entrar nesta página com itens
  // no carrinho. Cobre tanto quem passou pelo carrinho normal como quem veio
  // do botão "Comprar Agora" (que só dispara AddToCart e navega para aqui —
  // evita duplicar o InitiateCheckout nesse fluxo).
  useEffect(() => {
    if (!mounted || checkoutTracked.current || activeItems.length === 0) return
    checkoutTracked.current = true
    track('InitiateCheckout', {
      content_ids: activeItems.map((i) => i.slug),
      content_type: 'product',
      contents: activeItems.map((i) => ({ id: i.slug, quantity: i.quantity })),
      num_items: activeItems.reduce((s, i) => s + i.quantity, 0),
      value: totals.total,
      currency: CURRENCY,
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted])

  const { register, handleSubmit, watch, reset, setValue, formState: { errors } } = useForm<CheckoutFormData>({
    resolver: zodResolver(onlyDigital ? digitalCheckoutFormSchema : checkoutFormSchema) as any,
    defaultValues: { paymentMethod: 'cash_on_delivery', city: 'Luanda', province: 'Luanda', country: 'Angola' },
  })

  // Métodos de pagamento — reflecte o que o admin activou/mostrou em
  // Configurações > Pagamentos. Um método só é seleccionável se existir
  // aqui E tiver status 'active'; caso contrário aparece desactivado com
  // um badge (ou nem aparece, se o admin desligou "Mostrar").
  useEffect(() => {
    fetch('/api/payment-methods')
      .then(r => r.ok ? r.json() : [])
      .then((list: PaymentMethodMeta[]) => {
        const map = Object.fromEntries(list.map(m => [m.type, m]))
        setPaymentMethods(map)
      })
      .catch(() => setPaymentMethods({}))
  }, [])

  // Pre-fill from customer profile if logged in
  useEffect(() => {
    fetch('/api/conta/profile')
      .then(r => { setSignedIn(r.ok); return r.ok ? r.json() : null })
      .then(profile => {
        if (!profile) return
        reset((prev) => ({
          ...prev,
          name: profile.name ?? prev.name,
          email: profile.email ?? prev.email,
          phone: profile.phone ?? prev.phone,
        }))
        // Also try to fetch default address
        return fetch('/api/conta/addresses')
      })
      .then(r => r?.ok ? r.json() : null)
      .then(addresses => {
        if (!Array.isArray(addresses) || addresses.length === 0) return
        const def = addresses.find((a: { isDefault: boolean }) => a.isDefault) ?? addresses[0]
        if (def) {
          reset((prev) => ({
            ...prev,
            street: def.street ?? prev.street,
            city: def.city ?? prev.city,
            province: def.province ?? prev.province,
            country: def.country ?? prev.country,
          }))
        }
      })
      .catch(() => { /* not logged in — ignore */ })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Captura o nome/email/telefone à medida que o cliente os preenche, mesmo
  // que nunca conclua a compra — permite ao admin fazer follow-up de
  // carrinhos abandonados por visitantes não autenticados (antes, ficavam
  // sempre como "Visitante anónimo" sem nenhum contacto).
  const watchedName = watch('name')
  const watchedEmail = watch('email')
  const watchedPhone = watch('phone')
  useEffect(() => {
    if (!watchedName && !watchedEmail && !watchedPhone) return
    const t = setTimeout(() => {
      fetch('/api/cart/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: watchedName, email: watchedEmail, phone: watchedPhone }),
        keepalive: true,
      }).catch(() => {})
    }, 1000)
    return () => clearTimeout(t)
  }, [watchedName, watchedEmail, watchedPhone])

  const paymentMethod = watch('paymentMethod')

  // Enquanto paymentMethods ainda não carregou, mostra tudo (evita flash de
  // "sem opções"); depois de carregar, só mostra o que o admin marcou
  // "Mostrar" e só permite seleccionar o que está "Activo".
  const isMethodShown = (type: string) => paymentMethods === null || !!paymentMethods[type]
  const isMethodActive = (type: string) => !(hasDigital && type === 'cash_on_delivery') && (paymentMethods === null || paymentMethods[type]?.status === 'active')
  // Se o método escolhido não serve para este carrinho, passa ao primeiro que serve
  const usable = METHODS.filter((m) => isMethodActive(m.type)).map((m) => m.type)
  const fallback = paymentMethods !== null && !usable.includes(paymentMethod) ? usable[0] : undefined
  useEffect(() => { if (fallback) setValue('paymentMethod', fallback) }, [fallback, setValue])
  const methodBadge = (type: string) => {
    const status = paymentMethods?.[type]?.status
    if (status && status !== 'active') return STATUS_BADGE_LABEL[status] ?? null
    return hasDigital && type === 'cash_on_delivery' ? 'Não dá para cursos e infoprodutos' : null
  }

  // Buscar contas bancárias quando Transferência Bancária é seleccionada
  useEffect(() => {
    if (paymentMethod === 'bank_transfer' && bankAccounts.length === 0) {
      fetch('/api/bank-accounts')
        .then(r => r.ok ? r.json() : [])
        .then(setBankAccounts)
        .catch(() => {})
    }
  }, [paymentMethod, bankAccounts.length])

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function onSubmit(data: any) {
    if (activeItems.length === 0) return
    setLoading(true)
    setError('')
    try {
      // A mesma chave acompanha a tentativa enquanto o servidor não responder:
      // se a rede falhar a meio e o cliente repetir, não se cria outra encomenda.
      attemptKey.current ??= crypto.randomUUID()
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          items: activeItems,
          couponCode: coupon?.code,
          idempotencyKey: attemptKey.current,
        }),
      })
      const result = await res.json()
      attemptKey.current = null // já houve resposta: a próxima tentativa é outra encomenda
      if (!res.ok) throw new Error(result.error ?? 'Não conseguimos registar a encomenda. Tente de novo.')

      // Meta Pixel — Purchase, no momento em que o pedido é feito (não
      // esperamos pela entrega nem pela confirmação de pagamento, porque
      // é este o único momento comum aos 4 métodos de pagamento e aos 3
      // destinos possíveis depois do checkout). Trava por sessionStorage
      // evita duplicar caso o idempotencyKey devolva um pedido já existente
      // (retry de rede) ou o utilizador volte atrás e reenvie.
      if (result.orderId) {
        const dedupeKey = `fb_purchase_${result.orderId}`
        if (!sessionStorage.getItem(dedupeKey)) {
          sessionStorage.setItem(dedupeKey, '1')
          track('Purchase', {
            content_ids: activeItems.map((i) => i.slug),
            content_type: 'product',
            contents: activeItems.map((i) => ({
              id: i.slug,
              quantity: i.quantity,
              item_price: toNumber(i.salePrice ?? i.price),
            })),
            num_items: activeItems.reduce((s, i) => s + i.quantity, 0),
            value: result.total ?? totals.total,
            currency: CURRENCY,
            order_id: result.orderId,
          }, `purchase-${result.orderId}`)

          // Google Ads — conversão "Compra", disparada no mesmo momento e
          // protegida pelo mesmo dedupeKey (evita contar duas vezes em caso
          // de reenvio/retry).
          trackPurchaseConversion({
            value: result.total ?? totals.total,
            currency: CURRENCY,
            transactionId: result.orderId,
          })
        }
      }

      saveLastOrder({ id: result.orderId, total: result.total ?? totals.total, email: data.email, paymentMethod: data.paymentMethod, digital: onlyDigital ? 'all' : hasDigital ? 'some' : undefined })
      setDone(true)
      clearCart()
      // Multicaixa Express: aguardar aprovação do push na app MCX Express
      // (AppyPay) ou concluir na iframe da EMIS GPO directa (iframeUrl).
      if (result.awaitApproval || result.iframeUrl) {
        const params = new URLSearchParams({
          orderId: result.orderId,
          ref: result.transactionReference ?? '',
          ...(result.iframeUrl ? { iframeUrl: result.iframeUrl } : {}),
        })
        router.push(`/pagamento/emis?${params.toString()}`)
      } else if (result.paymentReference) {
        // Pagamento por Referência: mostrar entidade + referência
        const pr = result.paymentReference
        const params = new URLSearchParams({
          orderId: result.orderId,
          ref: result.transactionReference ?? '',
          entity: pr.entity ?? '',
          reference: pr.reference ?? '',
          amount: String(pr.amount ?? ''),
          ...(pr.expiresAt ? { expiresAt: pr.expiresAt } : {}),
        })
        router.push(`/pagamento/referencia?${params.toString()}`)
      } else {
        router.replace(`/checkout/confirmado?pedido=${result.orderId}`)
      }
    } catch (err) {
      setError(err instanceof TypeError ? 'Sem ligação à internet. Verifique e carregue outra vez em confirmar.' : err instanceof Error ? err.message : 'Algo correu mal. Tente de novo.')
    } finally {
      setLoading(false)
    }
  }

  if (!mounted || done) {
    return (
      <div className="flex justify-center items-center gap-3 px-4 py-32 text-vn-muted" role="status">
        <Loader2 className="w-5 h-5 animate-spin" aria-hidden />
        {done ? 'A concluir a sua encomenda' : 'A abrir'}
      </div>
    )
  }

  if (activeItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="vn-title mb-6">O seu carrinho está vazio</h1>
        <Link href="/produtos" className="vn-btn">Ver produtos</Link>
      </div>
    )
  }

  const requiresPhone = paymentMethods === null || paymentMethods.multicaixa_express?.requiresPhone

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-7">Finalizar compra</h1>

      {hasDigital && signedIn === false && (
        <div className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-5 sm:p-6 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="font-bold text-vn-text">Entre na sua conta para continuar</h2>
            <p className="text-sm text-vn-muted mt-0.5">É na conta que os cursos e infoprodutos ficam guardados. O carrinho continua como está.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/conta/login?callbackUrl=/checkout" className="vn-btn">Entrar</Link>
            <Link href="/conta/registar?callbackUrl=/checkout" className="vn-btn-soft">Criar conta</Link>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="lg:grid lg:grid-cols-3 lg:gap-8 lg:items-start">
        <div className="lg:col-span-2 space-y-5 mb-5 lg:mb-0">
          <fieldset className="vn-card p-5 sm:p-6">
            <legend className="float-left w-full text-lg font-bold text-vn-text mb-4">Os seus dados</legend>
            <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="name">Nome completo</Label>
                <Input id="name" autoComplete="name" {...register('name')} error={errors.name?.message} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" type="tel" autoComplete="tel" {...register('phone')} error={errors.phone?.message} className="mt-1.5" placeholder="923 000 000" />
              </div>
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" autoComplete="email" {...register('email')} error={errors.email?.message} className="mt-1.5" />
              </div>
            </div>
          </fieldset>

          {!onlyDigital && <fieldset className="vn-card p-5 sm:p-6">
            <legend className="float-left w-full text-lg font-bold text-vn-text mb-4">Onde entregamos</legend>
            <div className="clear-both grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <Label htmlFor="street">Bairro, rua e número</Label>
                <Input id="street" autoComplete="street-address" {...register('street')} error={errors.street?.message} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="city">Cidade</Label>
                <Input id="city" {...register('city')} error={errors.city?.message} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="province">Província</Label>
                <Input id="province" {...register('province')} error={errors.province?.message} className="mt-1.5" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="notes">Ponto de referência ou recado (opcional)</Label>
                <Textarea id="notes" {...register('notes')} className="mt-1.5 min-h-20" />
              </div>
            </div>
          </fieldset>}

          <fieldset className="vn-card p-5 sm:p-6">
            <legend className="float-left w-full text-lg font-bold text-vn-text mb-4">Como quer pagar</legend>
            <div className="clear-both space-y-3">
              {METHODS.filter((m) => isMethodShown(m.type)).map(({ type, icon: Icon, label, text }) => {
                const active = isMethodActive(type)
                const badge = methodBadge(type)
                return (
                  <label
                    key={type}
                    className={`flex items-center gap-4 rounded-2xl border-2 p-4 ${
                      !active
                        ? 'cursor-not-allowed border-vn-border opacity-55'
                        : paymentMethod === type
                          ? 'cursor-pointer border-orange-500 bg-orange-500/10'
                          : 'cursor-pointer border-vn-border hover:border-orange-500/50'
                    }`}
                  >
                    <input type="radio" value={type} disabled={!active} {...register('paymentMethod')} className="w-5 h-5 flex-shrink-0 accent-orange-500" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-semibold text-vn-text">
                        {label}
                        {badge && <span className="ml-2 rounded-full bg-vn-hover px-2 py-0.5 text-xs text-vn-muted">{badge}</span>}
                      </span>
                      <span className="block text-sm text-vn-muted">{text}</span>
                    </span>
                    <Icon className="w-6 h-6 flex-shrink-0 text-vn-accent" aria-hidden />
                  </label>
                )
              })}

              {paymentMethod === 'bank_transfer' && isMethodActive('bank_transfer') && bankAccounts.length > 0 && (
                <div className="pt-2">
                  <p className="text-sm text-vn-muted mb-3">
                    Confirme primeiro a encomenda. A seguir mostramos outra vez estes dados, com o número para pôr na transferência.
                  </p>
                  <BankAccounts accounts={bankAccounts} />
                </div>
              )}

              {paymentMethod === 'multicaixa_express' && isMethodActive('multicaixa_express') && (requiresPhone ? (
                <div className="pt-2">
                  <Label htmlFor="mcxPhone">Número do Multicaixa Express</Label>
                  <Input id="mcxPhone" type="tel" {...register('mcxPhone')} error={errors.mcxPhone?.message as string | undefined} className="mt-1.5" placeholder="9XX XXX XXX" inputMode="numeric" />
                  <p className="text-sm text-vn-muted mt-2">Vai receber um pedido na aplicação e tem cerca de 90 segundos para o aprovar.</p>
                </div>
              ) : (
                <p className="text-sm text-vn-muted pt-1">O número do Multicaixa Express é pedido no passo seguinte.</p>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="vn-card p-5 sm:p-6 lg:sticky lg:top-24">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-lg font-bold text-vn-text">A sua encomenda</h2>
            <Link href="/carrinho" className="text-sm font-semibold text-vn-accent hover:underline">Alterar</Link>
          </div>
          <ul className="space-y-3 mb-4">
            {activeItems.map((item) => (
              <li key={item.productId} className="flex items-center gap-3">
                <div className="relative w-14 h-14 flex-shrink-0 rounded-xl bg-white border border-vn-border overflow-hidden">
                  <Image src={item.image} alt="" fill sizes="56px" className="object-contain p-1" />
                </div>
                <div className="flex-1 min-w-0 text-sm">
                  <p className="text-vn-text line-clamp-2 leading-snug">{item.name}</p>
                  <p className="text-vn-muted">
                    {item.quantity > 1 && `${item.quantity} × `}
                    {formatCurrency(item.salePrice ?? item.price)}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <dl className="border-t border-vn-border pt-4 space-y-2">
            {totals.discount > 0 && (
              <div className="flex justify-between text-sm text-emerald-700 dark:text-emerald-300">
                <dt>Cupão {coupon?.code}</dt>
                <dd>-{formatCurrency(totals.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-xl font-bold text-vn-text">
              <dt>Total</dt>
              <dd>{formatCurrency(totals.total)}</dd>
            </div>
          </dl>

          {error && <p role="alert" className="mt-4 rounded-2xl bg-red-500/10 border border-red-500/30 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}

          <Button type="submit" loading={loading} disabled={hasDigital && signedIn === false} size="lg" className="w-full mt-5">Confirmar encomenda</Button>
          <p className="text-sm text-vn-muted text-center mt-3">{onlyDigital ? 'O acesso abre assim que confirmarmos o pagamento.' : 'Depois de confirmar, ligamos para combinar a entrega.'}</p>
        </aside>
      </form>
    </div>
  )
}
