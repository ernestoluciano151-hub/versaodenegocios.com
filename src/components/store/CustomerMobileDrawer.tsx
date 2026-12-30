'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { LogOut, X } from 'lucide-react'
import { CUSTOMER_NAV } from './customerNav'
import { useUIStore } from '@/store/ui'
import { getInitials } from '@/lib/utils'

interface Props {
  customer: { name: string; email: string; image?: string | null }
}

export function CustomerMobileDrawer({ customer }: Props) {
  const { mobileMenuOpen, closeMobileMenu } = useUIStore()
  const pathname = usePathname()
  const startXRef = useRef<number>(0)
  const drawerRef = useRef<HTMLDivElement>(null)

  useEffect(() => { closeMobileMenu() }, [pathname])
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileMenuOpen])

  function handleTouchStart(e: React.TouchEvent) {
    startXRef.current = e.touches[0].clientX
  }
  function handleTouchEnd(e: React.TouchEvent) {
    const deltaX = e.changedTouches[0].clientX - startXRef.current
    if (deltaX < -60) closeMobileMenu() // swipe left to close
  }

  function isActive(href: string, exact?: boolean) {
    return exact ? pathname === href : pathname.startsWith(href)
  }

  if (!mobileMenuOpen) return null

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40 lg:hidden"
        onClick={closeMobileMenu}
        style={{ animation: 'fadeIn 200ms ease forwards' }}
      />
      {/* Drawer */}
      <aside
        ref={drawerRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="fixed left-0 top-0 h-full w-72 bg-vn-solid z-50 lg:hidden rounded-r-3xl overflow-hidden flex flex-col shadow-2xl animate-slide-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-vn-border ">
          <div className="flex items-center gap-3">
            {customer.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={customer.image} alt={customer.name} className="w-10 h-10 rounded-full object-cover " />
            ) : (
              <div className="w-10 h-10 bg-orange-500 rounded-full flex items-center justify-center text-vn-ink font-bold text-sm flex-shrink-0">
                {getInitials(customer.name)}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-vn-text truncate text-sm">{customer.name}</p>
              <p className="text-xs text-vn-muted truncate">{customer.email}</p>
            </div>
          </div>
          <button type="button" aria-label="Fechar menu" onClick={closeMobileMenu} className="p-2 text-vn-text hover:bg-vn-hover rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5" aria-label="A minha conta">
          {CUSTOMER_NAV.map(({ href, label, icon: Icon, exact }) => {
            const active = isActive(href, exact)
            return (
              <Link
                key={href}
                href={href}
                onClick={closeMobileMenu}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-full px-4 py-3 font-semibold ${active ? 'bg-orange-500 text-vn-ink' : 'text-vn-text hover:bg-vn-hover'}`}
              >
                <Icon className={`w-5 h-5 ${active ? '' : 'text-vn-muted'}`} aria-hidden />
                {label}
              </Link>
            )
          })}
        </nav>

        {/* Logout */}
        <div className="border-t border-vn-border p-2">
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-700 dark:text-red-300 hover:bg-red-500/10 rounded-full transition-colors"
          >
            <LogOut className="w-5 h-5" />
            Sair da conta
          </button>
        </div>
      </aside>
    </>
  )
}
