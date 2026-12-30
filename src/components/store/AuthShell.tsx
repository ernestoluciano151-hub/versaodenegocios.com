import type { ReactNode } from 'react'

/** Moldura das páginas de entrar, criar conta e recuperar a palavra-passe. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="max-w-md mx-auto px-4 py-10 md:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-vn-text text-center">{title}</h1>
      <p className="text-vn-muted text-center mt-2 mb-7">{subtitle}</p>
      <div className="vn-card p-6 sm:p-8">{children}</div>
    </div>
  )
}
