import type { ReactNode } from 'react'
import { TopBar } from './TopBar'

/** Barra de cima, margens e deslocamento das páginas do admin. */
export function AdminPage({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar title={title} />
      <div className="flex-1 overflow-y-auto p-4 sm:p-6">
        {subtitle && <p className="text-vn-muted mb-5">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}
