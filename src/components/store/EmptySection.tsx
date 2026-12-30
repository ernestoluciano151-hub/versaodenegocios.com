import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

/** Página de uma secção que ainda não tem nada publicado. */
export function EmptySection({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <div className="max-w-xl mx-auto px-4 py-20 md:py-28 text-center">
      <div className="vn-glass rounded-3xl px-6 py-12 sm:px-10">
        <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-orange-500/15 text-vn-accent flex items-center justify-center">
          <Icon className="w-8 h-8" aria-hidden />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-3">{title}</h1>
        <p className="text-vn-muted text-balance mb-8">
          Ainda não foi publicado nenhum conteúdo ou produto. Volte mais tarde.
        </p>
        <Link
          href="/produtos"
          className="inline-flex items-center justify-center h-12 px-7 rounded-full bg-orange-500 hover:bg-orange-600 text-vn-ink text-sm font-bold"
        >
          Ver produtos da loja
        </Link>
      </div>
    </div>
  )
}
