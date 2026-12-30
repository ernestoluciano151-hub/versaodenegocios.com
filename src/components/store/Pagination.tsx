import Link from 'next/link'

/** Páginas de resultados. `href` recebe o número da página e devolve o endereço. */
export function Pagination({ page, totalPages, href }: { page: number; totalPages: number; href: (page: number) => string }) {
  if (totalPages <= 1) return null
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  )
  return (
    <nav className="flex flex-wrap justify-center items-center gap-2 mt-10" aria-label="Páginas">
      {page > 1 && <Link href={href(page - 1)} className="vn-btn-soft">Anterior</Link>}
      {pages.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && p - pages[i - 1] > 1 && <span className="text-vn-muted" aria-hidden>…</span>}
          <Link
            href={href(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`${p === page ? 'vn-btn' : 'vn-btn-soft'} min-w-12 px-3`}
          >
            {p}
          </Link>
        </span>
      ))}
      {page < totalPages && <Link href={href(page + 1)} className="vn-btn-soft">Seguinte</Link>}
    </nav>
  )
}
