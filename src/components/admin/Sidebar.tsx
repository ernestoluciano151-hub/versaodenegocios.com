'use client'

import NextImage from 'next/image'
import { usePathname } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useUIStore } from '@/store/ui'
import { cn } from '@/lib/utils'
import type { PermissionMap } from '@/lib/permissions'
import { AdminNav } from './AdminNav'

interface Props {
  role: string
  permissions: PermissionMap
}

export function Sidebar({ role, permissions }: Props) {
  const pathname = usePathname()
  const { sidebarOpen, toggleSidebar } = useUIStore()

  // A página de entrada não tem menu
  if (pathname === '/admin/login') return null

  return (
    <aside
      className={cn(
        'hidden md:flex flex-col bg-vn-solid border-r border-vn-border transition-all duration-300 flex-shrink-0',
        sidebarOpen ? 'w-60' : 'w-16'
      )}
    >
      <div className="flex items-center gap-2.5 px-4 h-16 border-b border-vn-border">
        <NextImage src="/logo-vidro.png" alt="" width={32} height={32} className="rounded-lg flex-shrink-0" />
        {sidebarOpen && <span className="font-extrabold text-vn-text truncate">VN Commerce</span>}
      </div>

      <AdminNav role={role} permissions={permissions} pathname={pathname} collapsed={!sidebarOpen} />

      <button
        type="button"
        onClick={toggleSidebar}
        className="flex items-center justify-center h-11 border-t border-vn-border text-vn-muted hover:bg-vn-hover"
        aria-label={sidebarOpen ? 'Recolher menu' : 'Abrir menu'}
      >
        {sidebarOpen ? <ChevronLeft className="w-4 h-4" aria-hidden /> : <ChevronRight className="w-4 h-4" aria-hidden />}
      </button>
    </aside>
  )
}
