'use client'

import React from 'react'
import Link from 'next/link'
import { ExternalLink, Menu, LogOut } from 'lucide-react'
import { signOut } from 'next-auth/react'
import { useUIStore } from '@/store/ui'
import { getInitials } from '@/lib/utils'
import { ThemeToggle } from '@/components/store/ThemeToggle'
import { NotificationPanel } from './NotificationPanel'

interface TopBarProps {
  title: string
  userName?: string
  userEmail?: string
  actions?: React.ReactNode
}

export function TopBar({ title, userName = 'Admin', userEmail, actions }: TopBarProps) {
  const { toggleSidebar, openMobileMenu } = useUIStore()

  return (
    <header className="h-16 border-b border-vn-border bg-vn-solid flex items-center justify-between px-4 gap-4">
      <div className="flex items-center gap-2 min-w-0">
        {/* Desktop: colapsa sidebar */}
        <button
          onClick={toggleSidebar}
          className="hidden md:flex p-2 rounded-full hover:bg-vn-hover text-vn-muted"
          aria-label="Recolher menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        {/* Mobile: abre drawer */}
        <button
          onClick={openMobileMenu}
          className="flex md:hidden p-2 rounded-full hover:bg-vn-hover text-vn-muted"
          aria-label="Abrir menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-bold text-vn-text truncate">{title}</h1>
        {actions && <div className="flex-shrink-0">{actions}</div>}
      </div>

      <div className="flex items-center gap-1 flex-shrink-0">
        <Link
          href="/"
          target="_blank"
          className="hidden sm:flex items-center gap-1.5 text-sm text-vn-muted hover:text-vn-text px-3 py-1.5 rounded-full hover:bg-vn-hover"
        >
          <ExternalLink className="w-4 h-4" />
          Ver loja
        </Link>

        <ThemeToggle />
        <NotificationPanel />

        <div className="flex items-center gap-2 pl-2 border-l border-vn-border">
          <div className="w-8 h-8 bg-orange-500 rounded-full flex items-center justify-center text-vn-ink text-xs font-bold">
            {getInitials(userName)}
          </div>
          {userEmail && (
            <div className="hidden md:block">
              <p className="text-xs font-medium text-vn-text">{userName}</p>
              <p className="text-xs text-vn-muted">{userEmail}</p>
            </div>
          )}
          <button
            onClick={() => signOut({ callbackUrl: '/admin/login' })}
            className="p-2 rounded-full hover:bg-red-500/10 text-vn-muted hover:text-red-700 dark:hover:text-red-300 transition-colors"
            title="Terminar sessão"
            aria-label="Terminar sessão"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  )
}
