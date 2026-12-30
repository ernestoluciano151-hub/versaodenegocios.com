'use client'

import { create } from 'zustand'

interface WishlistStore {
  ids: string[]
  signedIn: boolean
  /** Chamado pelo menu quando se sabe se há cliente com sessão iniciada. */
  sync: (signedIn: boolean) => Promise<void>
  /** Junta ou tira o produto. Devolve "login" se o cliente ainda não entrou. */
  toggle: (productId: string) => Promise<'ok' | 'login' | 'error'>
}

export const useWishlistStore = create<WishlistStore>((set, get) => ({
  ids: [],
  signedIn: false,
  sync: async (signedIn) => {
    if (!signedIn) return set({ signedIn, ids: [] })
    if (get().signedIn) return
    set({ signedIn })
    try {
      const res = await fetch('/api/conta/wishlist')
      if (!res.ok) return
      const items = (await res.json()) as { productId: string }[]
      set({ ids: items.map((i) => i.productId) })
    } catch {
      // sem rede: os corações ficam vazios, mas continuam a funcionar
    }
  },
  toggle: async (productId) => {
    const before = get().ids
    const saved = before.includes(productId)
    set({ ids: saved ? before.filter((id) => id !== productId) : [...before, productId] })
    try {
      const res = await fetch(`/api/conta/wishlist/${productId}`, { method: saved ? 'DELETE' : 'POST' })
      if (res.ok) return 'ok'
      set({ ids: before })
      return res.status === 401 || res.status === 403 ? 'login' : 'error'
    } catch {
      set({ ids: before })
      return 'error'
    }
  },
}))
