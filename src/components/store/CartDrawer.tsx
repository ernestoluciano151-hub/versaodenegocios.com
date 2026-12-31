'use client'

import Link from 'next/link'
import Image from 'next/image'
import { X, Trash2, ShoppingBag } from 'lucide-react'
import { SECTION } from '@/lib/courses/rules'
import { useMounted } from '@/lib/useMounted'
import { useCartStore } from '@/store/cart'
import { useUIStore } from '@/store/ui'
import { QuantityStepper } from './QuantityStepper'
import { formatCurrency } from '@/lib/utils'

export function CartDrawer() {
  const { items, removeItem, updateQuantity, getTotals } = useCartStore()
  const { cartOpen, closeCart } = useUIStore()
  const totals = getTotals()
  // O carrinho vem do browser do cliente: só se mostra depois de a página arrancar,
  // para bater certo com o que o servidor enviou.
  const mounted = useMounted()
  const activeItems = mounted ? items.filter((i) => !i.savedForLater) : []

  return (
    <>
      {/* Overlay */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
          onClick={closeCart}
        />
      )}

      {/* Gaveta */}
      <div
        inert={!cartOpen}
        role="dialog"
        aria-modal="true"
        aria-label="Carrinho"
        className={`fixed right-0 top-0 h-dvh w-full max-w-md z-50 bg-vn-solid text-vn-text shadow-xl flex flex-col sm:rounded-l-3xl transform transition-transform duration-300 ${
          cartOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-vn-border">
          <h2 className="text-lg font-extrabold">Carrinho</h2>
          <button type="button" onClick={closeCart} className="p-2 rounded-full hover:bg-vn-hover" aria-label="Fechar carrinho">
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5">
          {activeItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full gap-4 text-vn-muted">
              <ShoppingBag className="w-12 h-12" aria-hidden />
              <p>O seu carrinho está vazio.</p>
              <button type="button" className="vn-btn-soft" onClick={closeCart}>Continuar a comprar</button>
            </div>
          ) : (
            <ul className="divide-y divide-vn-border">
              {activeItems.map((item) => (
                <li key={item.productId} className="flex gap-3 py-4">
                  <div className="relative w-18 h-18 flex-shrink-0 rounded-2xl bg-white border border-vn-border overflow-hidden">
                    <Image src={item.image} alt="" fill sizes="72px" className="object-contain p-1.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start gap-1">
                      <p className="flex-1 text-sm font-semibold line-clamp-2 leading-snug">{item.name}</p>
                      <button type="button" onClick={() => removeItem(item.productId)} className="p-2 -mt-1.5 -mr-2 rounded-full text-vn-muted hover:text-red-600" aria-label={`Retirar ${item.name}`}>
                        <Trash2 className="w-4 h-4" aria-hidden />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      {item.kind ? <p className="text-sm text-vn-muted">{SECTION[item.kind].item}</p> : <QuantityStepper value={item.quantity} max={item.stock} onChange={(q) => updateQuantity(item.productId, q)} />}
                      <p className="text-sm font-bold">{formatCurrency((item.salePrice ?? item.price) * item.quantity)}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {activeItems.length > 0 && (
          <div className="border-t border-vn-border p-5">
            {totals.discount > 0 && (
              <p className="flex justify-between text-sm text-emerald-700 dark:text-emerald-300 mb-1">
                <span>Desconto</span>
                <span>-{formatCurrency(totals.discount)}</span>
              </p>
            )}
            <p className="flex justify-between text-lg font-bold mb-4">
              <span>Total</span>
              <span>{formatCurrency(totals.total)}</span>
            </p>
            <Link href="/checkout" onClick={closeCart} className="vn-btn w-full">Finalizar compra</Link>
            <Link href="/carrinho" onClick={closeCart} className="block text-center text-sm font-semibold text-vn-accent hover:underline mt-4">Ver carrinho</Link>
          </div>
        )}
      </div>
    </>
  )
}
