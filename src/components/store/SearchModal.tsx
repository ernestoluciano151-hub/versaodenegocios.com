'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { Search, X, Loader2 } from 'lucide-react'
import { useUIStore } from '@/store/ui'
import { formatCurrency } from '@/lib/utils'

interface SearchResult {
  id: string
  name: string
  slug: string
  brand: string
  price: number
  salePrice?: number
  images: string[]
}

export function SearchModal() {
  const { searchOpen, closeSearch } = useUIStore()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return }
    setLoading(true)
    try {
      const res = await fetch(`/api/products?search=${encodeURIComponent(q)}&limit=6`)
      const data = await res.json()
      setResults(data.products ?? [])
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => search(query), 300)
    return () => clearTimeout(timer)
  }, [query, search])

  useEffect(() => {
    if (!searchOpen) { setQuery(''); setResults([]) }
  }, [searchOpen])

  if (!searchOpen) return null

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeSearch} />
      <div className="relative max-w-2xl mt-16 mx-4 sm:mx-auto">
        <div className="bg-vn-solid border border-vn-border rounded-3xl shadow-2xl overflow-hidden">
          {/* Input */}
          <div className="flex items-center gap-3 p-4 border-b border-vn-border">
            <Search className="w-5 h-5 text-vn-muted flex-shrink-0" />
            <input
              autoFocus
              type="text"
              placeholder="Pesquisar produtos"
              aria-label="Pesquisar produtos"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="flex-1 bg-transparent text-vn-text placeholder:text-vn-muted focus:outline-none text-base"
            />
            {loading && <Loader2 className="w-4 h-4 text-vn-muted animate-spin" />}
            <button onClick={closeSearch} className="p-1 rounded hover:bg-vn-hover text-vn-muted" aria-label="Fechar pesquisa">
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <ul className="max-h-80 overflow-y-auto divide-y divide-vn-border">
              {results.map((product) => (
                <li key={product.id}>
                  <Link
                    href={`/produtos/${product.slug}`}
                    onClick={closeSearch}
                    className="flex items-center gap-3 p-3 hover:bg-vn-hover transition-colors"
                  >
                    <div className="w-12 h-12 relative bg-white rounded-lg flex-shrink-0 overflow-hidden">
                      <Image
                        src={product.images[0] ?? '/logo-vidro.png'}
                        alt={product.name}
                        fill
                        className="object-contain p-1"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-vn-muted">{product.brand}</p>
                      <p className="text-sm font-medium text-vn-text truncate">{product.name}</p>
                      <p className="text-sm font-bold text-vn-text">
                        {formatCurrency(product.salePrice ?? product.price)}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {query.length >= 2 && !loading && results.length === 0 && (
            <div className="p-6 text-center text-sm text-vn-muted">
              Não encontrámos &quot;{query}&quot;
            </div>
          )}

          {results.length > 0 && (
            <div className="p-3 border-t border-vn-border">
              <Link
                href={`/produtos?search=${encodeURIComponent(query)}`}
                onClick={closeSearch}
                className="block text-center text-sm font-semibold text-vn-accent hover:underline"
              >
                Ver todos os resultados para &quot;{query}&quot;
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
