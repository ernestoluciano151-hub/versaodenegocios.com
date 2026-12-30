'use client'

import { Heart } from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import { useWishlistStore } from '@/store/wishlist'

export function WishlistButton({ productId, className = '', withLabel = false }: { productId: string; className?: string; withLabel?: boolean }) {
  const saved = useWishlistStore((s) => s.ids.includes(productId))
  const toggle = useWishlistStore((s) => s.toggle)
  const router = useRouter()
  const pathname = usePathname()

  async function handleClick() {
    if ((await toggle(productId)) === 'login') {
      router.push(`/conta/login?callbackUrl=${encodeURIComponent(pathname)}`)
    }
  }

  const label = saved ? 'Tirar dos favoritos' : 'Guardar nos favoritos'
  return (
    <button type="button" onClick={handleClick} className={className} aria-label={label} aria-pressed={saved}>
      <Heart className={`w-5 h-5 ${saved ? 'fill-red-500 text-red-500' : ''}`} aria-hidden />
      {withLabel && label}
    </button>
  )
}
