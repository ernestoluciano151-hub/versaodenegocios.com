'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Compass, GraduationCap, Home, ShoppingCart, User } from 'lucide-react'
import { useMounted } from '@/lib/useMounted'
import { useCartStore } from '@/store/cart'
import { isActive } from './navLinks'

const ITEMS = [
  { href: '/', label: 'Início', icon: Home },
  { href: '/produtos', label: 'Explorar', icon: Compass },
  { href: '/cursos', label: 'Cursos', icon: GraduationCap },
  { href: '/carrinho', label: 'Carrinho', icon: ShoppingCart },
  { href: '/conta', label: 'Conta', icon: User },
]

/** Barra inferior do telemóvel. Não aparece no pagamento nem na página de produto, que tem a sua barra de compra. */
export function BottomNav() {
  const pathname = usePathname()
  const { getItemCount } = useCartStore()
  const mounted = useMounted()

  if (isActive(pathname, '/checkout') || isActive(pathname, '/pagamento') || /^\/(produtos|cursos|infoprodutos)\/./.test(pathname)) return null
  const itemCount = mounted ? getItemCount() : 0

  return (
    <nav
      className="vn-glass md:hidden fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-30 rounded-full p-1.5 grid grid-cols-5"
      aria-label="Navegação rápida"
      data-no-print
    >
      {ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href)
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`relative flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-semibold ${
              active ? 'bg-orange-500 text-vn-ink' : 'text-vn-muted'
            }`}
          >
            <Icon className="w-5 h-5" aria-hidden />
            {label}
            {href === '/carrinho' && itemCount > 0 && (
              <span className="absolute top-0 left-1/2 ml-1.5 min-w-4 h-4 px-1 rounded-full bg-vn-ink text-white text-[10px] font-bold flex items-center justify-center">
                {itemCount > 99 ? '99+' : itemCount}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
