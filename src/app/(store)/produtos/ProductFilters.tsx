'use client'
import { useState, useEffect, useCallback } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { SlidersHorizontal, X } from 'lucide-react'

interface Category { id: string; name: string; slug: string }

interface Props {
  categories: Category[]
  brands: string[]
}

interface Filters {
  categoria?: string
  marca?: string
  precoMin?: string
  precoMax?: string
  promocao?: string
  novo?: string
  disponivel?: string
  destaque?: string
  ordenar?: string
}

export function ProductFilters({ categories, brands }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [open, setOpen] = useState(false)
  const [localFilters, setLocalFilters] = useState<Filters>({})

  // Sync from URL
  useEffect(() => {
    setLocalFilters({
      categoria: searchParams.get('categoria') ?? undefined,
      marca: searchParams.get('marca') ?? undefined,
      precoMin: searchParams.get('precoMin') ?? undefined,
      precoMax: searchParams.get('precoMax') ?? undefined,
      promocao: searchParams.get('promocao') ?? undefined,
      novo: searchParams.get('novo') ?? undefined,
      disponivel: searchParams.get('disponivel') ?? undefined,
      destaque: searchParams.get('destaque') ?? undefined,
      ordenar: searchParams.get('ordenar') ?? undefined,
    })
  }, [searchParams])

  // Close on ESC
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  // Lock scroll when drawer open
  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [open])

  const applyFilters = useCallback((filters: Filters) => {
    const params = new URLSearchParams()
    const current = Object.fromEntries(searchParams.entries())
    const merged = { ...current, ...filters, pagina: undefined }
    Object.entries(merged).forEach(([k, v]) => {
      if (v && v !== 'undefined') params.set(k, v)
    })
    router.push(`/produtos?${params.toString()}`)
  }, [router, searchParams])

  function toggle(key: keyof Filters, value: string) {
    const updated = { ...localFilters, [key]: localFilters[key] === value ? undefined : value }
    setLocalFilters(updated)
    applyFilters(updated)
  }

  function clearAll() {
    setLocalFilters({})
    router.push('/produtos')
    setOpen(false)
  }

  const activeCount = Object.entries(localFilters).filter(([k, v]) => k !== 'ordenar' && v && v !== 'undefined').length
  const option = (active: boolean) =>
    `w-full text-left text-sm py-2 px-3 rounded-xl ${active ? 'bg-orange-500/15 text-vn-accent font-semibold' : 'text-vn-text hover:bg-vn-hover'}`

  // É uma variável e não um componente: assim os campos de preço não perdem o
  // cursor a cada número escrito.
  const content = (
    <div className="space-y-6">
      <FilterSection title="Categoria">
        {categories.map((cat) => (
          <button key={cat.id} type="button" onClick={() => toggle('categoria', cat.slug)} aria-pressed={localFilters.categoria === cat.slug} className={option(localFilters.categoria === cat.slug)}>
            {cat.name}
          </button>
        ))}
      </FilterSection>

      <FilterSection title="Preço (Kz)">
        <form
          onSubmit={(e) => { e.preventDefault(); applyFilters(localFilters); setOpen(false) }}
          className="space-y-2"
        >
          <div className="flex gap-2 items-center">
            <input type="number" min="0" inputMode="numeric" aria-label="Preço mínimo" placeholder="De" value={localFilters.precoMin ?? ''} onChange={(e) => setLocalFilters((f) => ({ ...f, precoMin: e.target.value }))} className="vn-input" />
            <input type="number" min="0" inputMode="numeric" aria-label="Preço máximo" placeholder="Até" value={localFilters.precoMax ?? ''} onChange={(e) => setLocalFilters((f) => ({ ...f, precoMax: e.target.value }))} className="vn-input" />
          </div>
          <button type="submit" className="vn-btn-soft w-full min-h-10 py-2">Aplicar preço</button>
        </form>
      </FilterSection>

      {brands.length > 0 && (
        <FilterSection title="Marca">
          <div className="max-h-52 overflow-y-auto">
            {brands.map((brand) => (
              <button key={brand} type="button" onClick={() => toggle('marca', brand)} aria-pressed={localFilters.marca === brand} className={option(localFilters.marca === brand)}>
                {brand}
              </button>
            ))}
          </div>
        </FilterSection>
      )}

      <FilterSection title="Mostrar só">
        {([
          ['disponivel', 'Em stock'],
          ['promocao', 'Em promoção'],
          ['novo', 'Novidades'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" onClick={() => toggle(key, 'true')} aria-pressed={localFilters[key] === 'true'} className={option(localFilters[key] === 'true')}>
            {label}
          </button>
        ))}
      </FilterSection>

      {activeCount > 0 && (
        <button type="button" onClick={clearAll} className="w-full text-sm font-semibold text-vn-accent hover:underline py-2">
          Limpar filtros
        </button>
      )}
    </div>
  )

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="lg:hidden vn-btn-soft mb-5">
        <SlidersHorizontal className="w-4 h-4" aria-hidden />
        {activeCount > 0 ? `Filtros (${activeCount})` : 'Filtros'}
      </button>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Filtros de produtos">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] flex flex-col rounded-t-3xl bg-vn-solid text-vn-text slide-in-from-bottom-4">
            <div className="flex items-center justify-between px-5 py-4 border-b border-vn-border">
              <span className="text-lg font-extrabold">Filtros</span>
              <button type="button" onClick={() => setOpen(false)} className="p-2 rounded-full hover:bg-vn-hover" aria-label="Fechar filtros">
                <X className="w-5 h-5" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{content}</div>
            <div className="border-t border-vn-border p-4">
              <button type="button" onClick={() => setOpen(false)} className="vn-btn w-full">Ver produtos</button>
            </div>
          </div>
        </div>
      )}

      <aside className="hidden lg:block w-64 flex-shrink-0">
        <div className="vn-card sticky top-24 p-5 max-h-[calc(100vh-7rem)] overflow-y-auto [scrollbar-width:none]">{content}</div>
      </aside>
    </>
  )
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={title}>
      <p className="px-3 mb-1.5 text-sm font-extrabold text-vn-text">{title}</p>
      {children}
    </div>
  )
}
