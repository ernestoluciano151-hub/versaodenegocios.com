'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { CartItem, CartTotals } from '@/types'

/** Guarda-se a regra e não o valor, para o desconto acompanhar as mudanças no carrinho. */
interface Coupon {
  code: string
  type: 'percentage' | 'fixed'
  value: number
}

interface CartStore {
  items: CartItem[]
  coupon?: Coupon
  shipping: number

  addItem: (item: Omit<CartItem, 'quantity'> & { quantity?: number }) => void
  removeItem: (productId: string) => void
  updateQuantity: (productId: string, quantity: number) => void
  toggleSavedForLater: (productId: string) => void
  clearCart: () => void
  applyCoupon: (coupon: Coupon) => void
  removeCoupon: () => void
  getTotals: () => CartTotals
  getItemCount: () => number
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get): CartStore => ({
      items: [],
      coupon: undefined,
      shipping: 0,

      addItem: (item) => {
        set((state) => {
          const existing = state.items.find((i) => i.productId === item.productId)
          if (existing) {
            return {
              items: state.items.map((i) =>
                i.productId === item.productId
                  ? { ...i, quantity: Math.min(i.quantity + (item.quantity ?? 1), i.stock) }
                  : i
              ),
            }
          }
          return { items: [...state.items, { ...item, quantity: item.quantity ?? 1 }] }
        })
      },

      removeItem: (productId) => {
        set((state) => ({ items: state.items.filter((i) => i.productId !== productId) }))
      },

      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId)
          return
        }
        set((state) => ({
          items: state.items.map((i) =>
            i.productId === productId ? { ...i, quantity: Math.min(quantity, i.stock) } : i
          ),
        }))
      },

      toggleSavedForLater: (productId) => {
        set((state) => ({
          items: state.items.map((i) =>
            i.productId === productId ? { ...i, savedForLater: !i.savedForLater } : i
          ),
        }))
      },

      clearCart: () => set({ items: [], coupon: undefined }),

      applyCoupon: (coupon) => set({ coupon }),

      removeCoupon: () => set({ coupon: undefined }),

      getTotals: (): CartTotals => {
        const { items, coupon, shipping } = get()
        const activeItems = items.filter((i) => !i.savedForLater)
        const subtotal = activeItems.reduce(
          (sum, i) => sum + (i.salePrice ?? i.price) * i.quantity,
          0
        )
        // Mesma conta que o servidor faz em /api/checkout, que é quem decide:
        // o cupão só desconta nos produtos da VN Commerce
        const ownSubtotal = activeItems.filter((i) => !i.partner).reduce((sum, i) => sum + (i.salePrice ?? i.price) * i.quantity, 0)
        const rawDiscount = !coupon ? 0 : coupon.type === 'percentage' ? (ownSubtotal * coupon.value) / 100 : coupon.value
        const discount = Math.min(ownSubtotal, Math.round(rawDiscount * 100) / 100)
        const itemCount = activeItems.reduce((sum, i) => sum + i.quantity, 0)
        return {
          subtotal,
          discount,
          shipping,
          total: Math.max(0, subtotal - discount + shipping),
          itemCount,
        }
      },

      getItemCount: () => {
        return get().items.filter((i) => !i.savedForLater).reduce((sum, i) => sum + i.quantity, 0)
      },
    }),
    { name: 'vn-cart' }
  )
)

// ── Sincronização com o servidor (carrinhos abandonados no admin) ─────────────
// O carrinho vive em localStorage (Zustand persist) para performance, mas o
// admin precisa de ver os carrinhos activos/abandonados — por isso replicamos
// o estado para a base de dados (Cart/CartItem) sempre que ele muda, com
// debounce para não disparar um pedido por cada clique.
if (typeof window !== 'undefined') {
  let syncTimer: ReturnType<typeof setTimeout> | null = null
  let lastSynced = ''

  const syncCart = (items: CartItem[]) => {
    const payload = JSON.stringify(
      items.map((i) => ({ productId: i.productId, quantity: i.quantity, savedForLater: !!i.savedForLater }))
    )
    if (payload === lastSynced) return
    lastSynced = payload
    fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: JSON.parse(payload) }),
      keepalive: true,
    }).catch(() => {})
  }

  useCartStore.subscribe((state) => {
    if (syncTimer) clearTimeout(syncTimer)
    syncTimer = setTimeout(() => syncCart(state.items), 1200)
  })
}
