export interface NavLink {
  href: string
  label: string
}

// Secções principais da loja. Cursos, infoprodutos e lojas mostram um aviso
// enquanto não houver nada publicado (ver EmptySection).
export const SECTION_LINKS: NavLink[] = [
  { href: '/cursos', label: 'Cursos' },
  { href: '/infoprodutos', label: 'Infoprodutos' },
  { href: '/lojas', label: 'Lojas' },
  { href: '/conta/afiliado', label: 'Afiliados' },
]

export function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/'
  return pathname === href || pathname.startsWith(`${href}/`)
}
