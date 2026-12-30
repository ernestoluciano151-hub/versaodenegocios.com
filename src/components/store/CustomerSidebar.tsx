'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut } from 'next-auth/react'
import { useState, useEffect, useRef } from 'react'
import { Bell, LogOut, Menu, X } from 'lucide-react'
import { CUSTOMER_NAV } from './customerNav'
import { getInitials } from '@/lib/utils'
import { useUIStore } from '@/store/ui'
import { getCustomerRoute, NotificationData } from '@/lib/notification-routes'

interface Props {
  customer: { name: string; email: string; image?: string | null }
}

export function CustomerSidebar({ customer }: Props) {
  const pathname = usePathname()
  const router = useRouter()
  const { openMobileMenu } = useUIStore()
  const [unreadCount, setUnreadCount] = useState(0)
  const [bellOpen, setBellOpen] = useState(false)
  const [notifications, setNotifications] = useState<{ id: string; type: string; title: string; message: string; read: boolean; createdAt: string; data?: Record<string, unknown> | null }[]>([])
  const bellRef = useRef<HTMLDivElement>(null)

  // Polling fallback every 30s
  useEffect(() => {
    async function fetchNotifs() {
      try {
        const res = await fetch('/api/conta/notifications', { cache: 'no-store' })
        if (res.ok) {
          const data = await res.json()
          setUnreadCount(data.unreadCount ?? 0)
          setNotifications((data.notifications ?? []).slice(0, 5))
        }
      } catch { /* silent */ }
    }
    fetchNotifs()
    const interval = setInterval(fetchNotifs, 30_000)
    return () => clearInterval(interval)
  }, [])

  // SSE connection
  useEffect(() => {
    let es: EventSource | null = null
    let retries = 0
    function connect() {
      es = new EventSource('/api/conta/notifications/stream')
      es.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.type === 'notifications') {
          setNotifications(prev => {
            const newIds = new Set(msg.notifications.map((n: { id: string }) => n.id))
            const merged = [...msg.notifications, ...prev.filter(p => !newIds.has(p.id))]
            return merged.slice(0, 5)
          })
          setUnreadCount(msg.unreadCount)
        } else if (msg.type === 'heartbeat') {
          setUnreadCount(msg.unreadCount)
        }
        retries = 0
      }
      es.onerror = () => {
        es?.close()
        retries++
        if (retries < 3) setTimeout(connect, Math.min(30000, 5000 * retries))
      }
    }
    connect()
    return () => es?.close()
  }, [])

  // Close bell dropdown on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) {
        setBellOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [])

  async function markAllRead() {
    await fetch('/api/conta/notifications', { method: 'PATCH' })
    setUnreadCount(0)
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    setBellOpen(false)
  }

  async function handleNotifClick(n: { id: string; type: string; data?: Record<string, unknown> | null; read: boolean }) {
    if (!n.read) {
      await fetch(`/api/conta/notifications/${n.id}`, { method: 'PATCH' })
      setUnreadCount(prev => Math.max(0, prev - 1))
      setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x))
    }
    setBellOpen(false)
    const route = getCustomerRoute(n.type, n.data as NotificationData)
    if (route) router.push(route)
  }

  function isActive(href: string, exact?: boolean) {
    return exact ? pathname === href : pathname.startsWith(href)
  }

  return (
    <div className="w-full lg:w-64 flex-shrink-0">
      {/* ── Mobile header (only visible on small screens) ── */}
      <div className="flex lg:hidden items-center justify-between mb-4 bg-vn-solid rounded-3xl border border-vn-border px-4 py-3">
        <button
          onClick={openMobileMenu}
          aria-label="Abrir menu"
          className="flex items-center gap-2 text-sm font-medium text-vn-text hover:text-vn-accent transition-colors"
        >
          <Menu className="w-5 h-5" />
          Menu
        </button>

        <p className="font-bold text-vn-text text-sm">A minha conta</p>

        {/* Notification bell */}
        <div className="relative" ref={bellRef}>
          <button
            onClick={() => setBellOpen(prev => !prev)}
            aria-label="Notificações"
            className="relative p-2 text-vn-muted hover:text-vn-accent transition-colors"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 bg-orange-500 text-vn-ink text-[10px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {bellOpen && (
            <div className="absolute right-0 top-full mt-2 w-[min(320px,calc(100vw-2rem))] bg-vn-solid rounded-3xl shadow-xl border border-vn-border z-50 overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-vn-border">
                <span className="font-semibold text-sm text-vn-text">Notificações</span>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <button onClick={markAllRead} className="text-xs text-vn-accent hover:underline">
                      Marcar todas como lidas
                    </button>
                  )}
                  <button onClick={() => setBellOpen(false)} className="text-vn-muted hover:text-vn-muted">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              {notifications.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-vn-muted">
                  <Bell className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
                  Sem notificações
                </div>
              ) : (
                <ul className="divide-y divide-vn-border max-h-64 overflow-y-auto">
                  {notifications.map(n => (
                    <li
                      key={n.id}
                      className={`px-4 py-3 cursor-pointer hover:bg-vn-hover transition-colors ${!n.read ? 'bg-orange-500/10' : ''}`}
                      onClick={() => handleNotifClick(n)}
                    >
                      <p className={`text-sm font-medium ${!n.read ? 'text-vn-text' : 'text-vn-muted'}`}>{n.title}</p>
                      <p className="text-xs text-vn-muted mt-0.5 line-clamp-1">{n.message}</p>
                    </li>
                  ))}
                </ul>
              )}
              <div className="px-4 py-2 border-t border-vn-border">
                <Link href="/conta/notificacoes" onClick={() => setBellOpen(false)} className="text-xs text-vn-accent hover:underline font-medium">
                  Ver todas as notificações
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Desktop sidebar (only visible on lg+) ── */}
      <aside className="w-full lg:w-64 flex-shrink-0 hidden lg:block">
        {/* Profile card */}
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-5 mb-4">
          <div className="flex items-center gap-3">
            {customer.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={customer.image} alt={customer.name} className="w-12 h-12 rounded-full object-cover" />
            ) : (
              <div className="w-12 h-12 bg-orange-500 rounded-full flex items-center justify-center text-vn-ink font-bold text-lg flex-shrink-0">
                {getInitials(customer.name)}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-semibold text-vn-text truncate">{customer.name}</p>
              <p className="text-xs text-vn-muted truncate">{customer.email}</p>
            </div>
          </div>
        </div>

        <nav className="vn-card p-2" aria-label="A minha conta">
          <ul className="space-y-0.5">
            {CUSTOMER_NAV.map(({ href, label, icon: Icon, exact }) => {
              const active = isActive(href, exact)
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold ${active ? 'bg-orange-500 text-vn-ink' : 'text-vn-text hover:bg-vn-hover'}`}
                  >
                    <Icon className={`w-4 h-4 ${active ? '' : 'text-vn-muted'}`} aria-hidden />
                    {label}
                    {href === '/conta/notificacoes' && unreadCount > 0 && (
                      <span className="ml-auto rounded-full bg-orange-500 px-2 text-xs font-bold text-vn-ink">{unreadCount > 9 ? '9+' : unreadCount}</span>
                    )}
                  </Link>
                </li>
              )
            })}
            <li className="border-t border-vn-border pt-1 mt-1">
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/' })}
                className="w-full flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300 hover:bg-red-500/10"
              >
                <LogOut className="w-4 h-4" aria-hidden />
                Sair
              </button>
            </li>
          </ul>
        </nav>
      </aside>
    </div>
  )
}
