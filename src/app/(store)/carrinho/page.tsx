'use client'

import { useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { ShoppingBag, Trash2 } from 'lucide-react'
import { QuantityStepper } from '@/components/store/QuantityStepper'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { productHref, SECTION } from '@/lib/courses/rules'
import { useMounted } from '@/lib/useMounted'
import { formatCurrency } from '@/lib/utils'
import { useCartStore } from '@/store/cart'

export default function CarrinhoPage() {
  const { items, removeItem, updateQuantity, getTotals, applyCoupon, removeCoupon, coupon } = useCartStore()
  const [couponInput, setCouponInput] = useState('')
  const [couponError, setCouponError] = useState('')
  const [couponLoading, setCouponLoading] = useState(false)
  const mounted = useMounted()
  const totals = getTotals()
  const activeItems = items.filter((i) => !i.savedForLater)

  async function handleCoupon(e: React.FormEvent) {
    e.preventDefault()
    const code = couponInput.trim()
    if (!code) return
    setCouponLoading(true)
    setCouponError('')
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, items: activeItems.map((i) => ({ productId: i.productId, quantity: i.quantity })) }),
      })
      const data = await res.json()
      if (!res.ok) {
        setCouponError(data.error ?? 'Não foi possível usar este cupão.')
        return
      }
      applyCoupon({ code: data.code, type: data.type, value: data.value })
      setCouponInput('')
    } catch {
      setCouponError('Não conseguimos verificar o cupão. Tente de novo.')
    } finally {
      setCouponLoading(false)
    }
  }

  if (!mounted) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
        <div className="skeleton h-9 w-40 rounded-xl mb-7" />
        <div className="skeleton h-40 rounded-3xl" />
      </div>
    )
  }

  if (activeItems.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <ShoppingBag className="w-12 h-12 mx-auto mb-4 text-vn-muted" aria-hidden />
        <h1 className="vn-title mb-2">O seu carrinho está vazio</h1>
        <p className="text-vn-muted mb-7">Escolha um produto e ele aparece aqui.</p>
        <Link href="/produtos" className="vn-btn">Ver produtos</Link>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12">
      <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-7">Carrinho</h1>

      <div className="lg:grid lg:grid-cols-3 lg:gap-8 lg:items-start">
        <ul className="lg:col-span-2 vn-card divide-y divide-vn-border px-4 sm:px-6 mb-6 lg:mb-0">
          {activeItems.map((item) => (
            <li key={item.productId} className="flex gap-4 py-5">
              <Link href={productHref(item.kind, item.slug)} className="relative w-20 h-20 sm:w-24 sm:h-24 flex-shrink-0 rounded-2xl bg-white border border-vn-border overflow-hidden" tabIndex={-1} aria-hidden>
                <Image src={item.image} alt="" fill sizes="96px" className="object-contain p-2" />
              </Link>
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2">
                  <div className="flex-1 min-w-0">
                    <Link href={productHref(item.kind, item.slug)} className="font-semibold text-vn-text hover:text-vn-accent line-clamp-2 leading-snug">{item.name}</Link>
                    <p className="text-sm text-vn-muted mt-0.5">{formatCurrency(item.salePrice ?? item.price)}</p>
                  </div>
                  <button type="button" onClick={() => removeItem(item.productId)} className="p-2 -mt-1 -mr-2 rounded-full text-vn-muted hover:text-red-600 hover:bg-vn-hover" aria-label={`Retirar ${item.name}`}>
                    <Trash2 className="w-4 h-4" aria-hidden />
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                  {item.kind ? <p className="text-sm text-vn-muted">{SECTION[item.kind].item}</p> : <QuantityStepper value={item.quantity} max={item.stock} onChange={(q) => updateQuantity(item.productId, q)} />}
                  <p className="font-bold text-vn-text">{formatCurrency((item.salePrice ?? item.price) * item.quantity)}</p>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <aside className="vn-card p-5 sm:p-6 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-vn-text mb-4">Resumo</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between text-vn-muted">
              <dt>{totals.itemCount === 1 ? '1 artigo' : `${totals.itemCount} artigos`}</dt>
              <dd>{formatCurrency(totals.subtotal)}</dd>
            </div>
            {coupon && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                <dt>
                  Cupão {coupon.code}{' '}
                  <button type="button" onClick={removeCoupon} className="underline text-vn-muted">retirar</button>
                </dt>
                <dd>-{formatCurrency(totals.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-xl font-bold text-vn-text border-t border-vn-border pt-3 mt-3">
              <dt>Total</dt>
              <dd>{formatCurrency(totals.total)}</dd>
            </div>
          </dl>

          {!coupon && (
            <form onSubmit={handleCoupon} className="flex gap-2 mt-5">
              <Input placeholder="Tem um cupão?" aria-label="Código do cupão" value={couponInput} onChange={(e) => setCouponInput(e.target.value.toUpperCase())} error={couponError} />
              <Button type="submit" loading={couponLoading} variant="outline" className="h-11">Usar</Button>
            </form>
          )}

          <Link href="/checkout" className="vn-btn w-full mt-5">Finalizar compra</Link>
          <Link href="/produtos" className="block text-center text-sm font-semibold text-vn-accent hover:underline mt-4">Continuar a comprar</Link>
        </aside>
      </div>
    </div>
  )
}
