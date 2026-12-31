'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ChevronDown, Heart, Menu, Search, ShoppingCart, User, X } from 'lucide-react'
import { memo, useEffect, useState } from 'react'
import { useMounted } from '@/lib/useMounted'
import { useCartStore } from '@/store/cart'
import { useUIStore } from '@/store/ui'
import { useWishlistStore } from '@/store/wishlist'
import { IdleLogout } from '@/components/IdleLogout'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'
import { SECTION_LINKS, isActive, type NavLink } from './navLinks'

interface NavCategory {
  id: string
  name: string
  slug: string
  showInMenu?: boolean
}

const PROMO_LINK: NavLink = { href: '/produtos?promocao=true', label: 'Promoções' }
/** Cursos e infoprodutos não se entregam nem se pagam na entrega. */
const DIGITAL_AREAS = ['/cursos', '/infoprodutos', '/membros', '/certificado', '/produtor']
const ICON_BUTTON = 'p-2.5 rounded-full text-vn-muted hover:text-vn-accent hover:bg-vn-hover'

export const Header = memo(function Header() {
  const { getItemCount } = useCartStore()
  const { openCart, openSearch, mobileMenuOpen, openMobileMenu, closeMobileMenu } = useUIStore()
  const pathname = usePathname()
  const mounted = useMounted()
  const [categories, setCategories] = useState<NavCategory[]>([])
  const [shopOpen, setShopOpen] = useState(false)
  const [signedIn, setSignedIn] = useState(false)
  const [endsAt, setEndsAt] = useState<number>()

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((data: unknown) => {
        const list = Array.isArray(data)
          ? (data as NavCategory[]).filter((c) => c.name && c.slug && c.showInMenu !== false)
          : []
        setCategories(list.slice(0, 8))
      })
      .catch(() => {
        // Sem categorias, o menu mostra só "Todos os produtos" e "Promoções"
      })
  }, [])

  // O menu não é recriado ao mudar de página, por isso a sessão é revista
  // sempre que se navega na área de conta (entrar ou sair).
  const accountPath = pathname.startsWith('/conta') ? pathname : ''
  useEffect(() => {
    let cancelled = false
    fetch('/api/auth/session')
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { user?: { type?: string }; endsAt?: number } | null) => {
        if (cancelled) return
        const customer = s?.user?.type === 'customer'
        setSignedIn(customer)
        setEndsAt(s?.endsAt)
        useWishlistStore.getState().sync(customer)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [accountPath])

  const itemCount = mounted ? getItemCount() : 0
  const shopLinks: NavLink[] = [
    { href: '/produtos', label: 'Todos os produtos' },
    ...categories.map((c) => ({ href: `/categoria/${c.slug}`, label: c.name })),
    PROMO_LINK,
  ]
  const shopActive = ['/produtos', '/categoria', '/pesquisa'].some((p) => isActive(pathname, p))
  const linkClass = (active: boolean) =>
    `text-sm font-semibold whitespace-nowrap hover:text-vn-accent ${active ? 'text-vn-accent' : 'text-vn-muted'}`

  return (
    <>
      {signedIn && <IdleLogout kind="customer" endsAt={endsAt} onEnd={() => setSignedIn(false)} />}
      {!DIGITAL_AREAS.some((area) => isActive(pathname, area)) && (
        <div className="bg-vn-ink text-gray-100 text-xs min-h-7 px-4 py-1.5 text-center">
          Entrega em Luanda. Pode pagar quando receber.
        </div>
      )}

      <header className="sticky top-3 z-40 mt-3 px-3 sm:px-6 lg:px-8">
        <div className="vn-glass relative max-w-7xl mx-auto rounded-full h-14 lg:h-16 pl-3 pr-2 lg:pl-4 lg:pr-3 flex items-center justify-between gap-2 lg:gap-5">
          <Link href="/" className="flex flex-shrink-0 rounded-full" aria-label="VN Commerce, página inicial">
            <Logo nameClassName="hidden sm:inline lg:hidden xl:inline" />
          </Link>

          <button
            type="button"
            onClick={openSearch}
            className="flex-1 lg:flex-none lg:w-52 xl:w-64 min-w-0 flex items-center gap-2 h-10 px-3.5 rounded-full bg-vn-solid border border-vn-border text-sm text-vn-muted hover:border-orange-500"
            aria-label="Pesquisar produtos"
          >
            <Search className="w-4 h-4 flex-shrink-0" aria-hidden />
            <span className="truncate">Pesquisar produtos</span>
          </button>

          <nav className="hidden lg:flex flex-1 items-center justify-center gap-5 xl:gap-6" aria-label="Navegação principal">
            <div
              className="relative flex items-center"
              onMouseEnter={() => setShopOpen(true)}
              onMouseLeave={() => setShopOpen(false)}
              onKeyDown={(e) => e.key === 'Escape' && setShopOpen(false)}
            >
              <Link href="/produtos" onClick={() => setShopOpen(false)} className={linkClass(shopActive)}>
                Loja
              </Link>
              <button
                type="button"
                onClick={() => setShopOpen((o) => !o)}
                className="p-1 rounded-full text-vn-muted hover:text-vn-accent"
                aria-label="Ver categorias da loja"
                aria-expanded={shopOpen}
              >
                <ChevronDown className={`w-4 h-4 transition-transform ${shopOpen ? 'rotate-180' : ''}`} aria-hidden />
              </button>
              {shopOpen && (
                <div className="absolute left-1/2 top-full -translate-x-1/2 pt-5">
                  <ul className="w-60 rounded-2xl bg-vn-solid border border-vn-border shadow-xl p-2">
                    {shopLinks.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          onClick={() => setShopOpen(false)}
                          className="block rounded-xl px-3 py-2 text-sm font-medium text-vn-text hover:bg-vn-hover hover:text-vn-accent"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {SECTION_LINKS.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass(isActive(pathname, link.href))}>
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center flex-shrink-0">
            <ThemeToggle />
            <Link href="/conta/favoritos" className={`${ICON_BUTTON} hidden md:flex`} aria-label="Favoritos">
              <Heart className="w-5 h-5" aria-hidden />
            </Link>
            <button
              type="button"
              onClick={openCart}
              className={`${ICON_BUTTON} relative hidden md:flex`}
              aria-label={`Carrinho${itemCount > 0 ? ` (${itemCount} ${itemCount === 1 ? 'artigo' : 'artigos'})` : ''}`}
            >
              <ShoppingCart className="w-5 h-5" aria-hidden />
              {itemCount > 0 && (
                <span
                  className="absolute top-0 right-0 min-w-5 h-5 px-1 rounded-full bg-orange-500 text-vn-ink text-xs font-bold flex items-center justify-center"
                  aria-hidden
                >
                  {itemCount > 99 ? '99+' : itemCount}
                </span>
              )}
            </button>
            <Link
              href="/conta"
              className="hidden md:flex items-center gap-2 h-10 ml-2 px-5 rounded-full bg-orange-500 hover:bg-orange-600 text-vn-ink text-sm font-bold whitespace-nowrap"
            >
              {signedIn && <User className="w-4 h-4" aria-hidden />}
              {signedIn ? 'Conta' : 'Entrar'}
            </Link>
            <button
              type="button"
              onClick={mobileMenuOpen ? closeMobileMenu : openMobileMenu}
              className={`${ICON_BUTTON} lg:hidden`}
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" aria-hidden /> : <Menu className="w-5 h-5" aria-hidden />}
            </button>
          </div>

          {mobileMenuOpen && (
            <nav
              className="lg:hidden absolute inset-x-0 top-full mt-2 rounded-3xl bg-vn-solid border border-vn-border shadow-xl p-4 max-h-[70vh] overflow-y-auto"
              aria-label="Menu móvel"
            >
              {[
                { title: 'Loja', links: shopLinks },
                {
                  title: 'Descobrir',
                  links: [...SECTION_LINKS, { href: '/conta/favoritos', label: 'Favoritos' }, { href: '/contacto', label: 'Contacto' }],
                },
              ].map((group) => (
                <div key={group.title} className="mb-3 last:mb-0">
                  <p className="px-3 pb-1 text-xs font-semibold text-vn-muted">{group.title}</p>
                  <ul className="grid grid-cols-2 gap-x-2">
                    {group.links.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          onClick={closeMobileMenu}
                          className="block rounded-xl px-3 py-2.5 text-sm font-medium text-vn-text hover:bg-vn-hover hover:text-vn-accent"
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          )}
        </div>
      </header>
    </>
  )
})
