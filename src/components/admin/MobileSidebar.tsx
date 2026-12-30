'use client'

import NextImage from 'next/image'
import { usePathname } from 'next/navigation'
import { X } from 'lucide-react'
import { useUIStore } from '@/store/ui'
import { useEffect } from 'react'
import type { PermissionMap } from '@/lib/permissions'
import { AdminNav } from './AdminNav'

interface Props {
  role: string
  permissions: PermissionMap
}

export function MobileSidebar({ role, permissions }: Props) {
  const pathname = usePathname()
  const { mobileMenuOpen, closeMobileMenu } = useUIStore()

  useEffect(() => { closeMobileMenu() }, [pathname, closeMobileMenu])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileMenuOpen])

  if (!mobileMenuOpen) return null

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40 md:hidden" onClick={closeMobileMenu} />
      <aside className="fixed left-0 top-0 h-dvh w-72 bg-vn-solid text-vn-text rounded-r-3xl overflow-hidden z-50 flex flex-col md:hidden animate-slide-in">
        <div className="flex items-center justify-between px-4 h-16 border-b border-vn-border">
          <div className="flex items-center gap-2.5">
            <NextImage src="/logo-vidro.png" className="rounded-lg" alt="" width={32} height={32} />
            <span className="font-extrabold">VN Commerce</span>
          </div>
          <button type="button" onClick={closeMobileMenu} className="p-2 rounded-full hover:bg-vn-hover" aria-label="Fechar menu">
            <X className="w-5 h-5" aria-hidden />
          </button>
        </div>
        <AdminNav role={role} permissions={permissions} pathname={pathname} />
      </aside>
    </>
  )
}
