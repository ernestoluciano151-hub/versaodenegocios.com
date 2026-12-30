'use client'

import { ChevronDown } from 'lucide-react'
import { useRouter, useSearchParams } from 'next/navigation'

export function SortSelect() {
  const router = useRouter()
  const searchParams = useSearchParams()

  function change(value: string) {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('pagina')
    if (value) params.set('ordenar', value)
    else params.delete('ordenar')
    router.push(`/produtos?${params.toString()}`)
  }

  return (
    <label className="relative flex-shrink-0">
      <span className="sr-only">Ordenar por</span>
      <select
        value={searchParams.get('ordenar') ?? ''}
        onChange={(e) => change(e.target.value)}
        className="vn-input appearance-none w-auto pr-10 text-sm font-semibold"
      >
        <option value="">Mais recentes</option>
        <option value="preco-asc">Mais baratos</option>
        <option value="preco-desc">Mais caros</option>
        <option value="nome">Nome (A a Z)</option>
      </select>
      <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-vn-muted pointer-events-none" aria-hidden />
    </label>
  )
}
