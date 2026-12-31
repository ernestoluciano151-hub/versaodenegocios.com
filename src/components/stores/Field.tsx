import type { ReactNode } from 'react'

/** Etiqueta, campo e ajuda, sempre pela mesma ordem. O campo tem de ter o mesmo `id`. */
export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium text-vn-text block mb-1">{label}</label>
      {children}
      {hint && <p className="text-sm text-vn-muted mt-1">{hint}</p>}
    </div>
  )
}
