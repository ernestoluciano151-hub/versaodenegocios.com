'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { Check, Copy, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatRate } from '@/lib/affiliate/commission'
import { formatCurrency } from '@/lib/utils'

interface AffiliateProduct {
  id: string
  name: string
  image: string | null
  store: string
  inStock: boolean
  price: number
  rate: number
  amount: number
  url: string
}

/** Produtos que o afiliado pode partilhar, dos que pagam mais para os que pagam menos. */
export function ProductsPanel() {
  const [products, setProducts] = useState<AffiliateProduct[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [copied, setCopied] = useState('')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/conta/affiliate/products')
      if (!res.ok) throw new Error(String(res.status))
      setProducts(await res.json())
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => { void (async () => { await load() })() }, [load])

  async function copy(product: AffiliateProduct) {
    try {
      await navigator.clipboard.writeText(product.url)
      setCopied(product.id)
      setTimeout(() => setCopied(''), 2000)
    } catch { /* o navegador não deixou copiar */ }
  }

  if (failed) {
    return (
      <div className="bg-vn-solid rounded-3xl border border-vn-border p-10 text-center">
        <p className="text-sm text-vn-muted mb-3">Não conseguimos carregar os produtos.</p>
        <Button size="sm" variant="outline" onClick={load}>Tentar de novo</Button>
      </div>
    )
  }
  if (!products) return <div className="h-48 bg-vn-hover rounded-3xl animate-pulse" />
  if (products.length === 0) {
    return (
      <div className="bg-vn-solid rounded-3xl border border-vn-border p-10 text-center">
        <Package className="w-8 h-8 text-vn-muted/40 mx-auto mb-2" />
        <p className="text-sm text-vn-muted">Ainda não há produtos com comissão para partilhar. Volte mais tarde.</p>
      </div>
    )
  }

  return (
    <ul className="bg-vn-solid rounded-3xl border border-vn-border divide-y divide-vn-border">
      {products.map((p) => (
        <li key={p.id} className="p-4 flex flex-wrap sm:flex-nowrap items-center gap-4">
          <span className="relative w-14 h-14 rounded-2xl bg-white border border-vn-border overflow-hidden flex-shrink-0 flex items-center justify-center">
            {p.image ? <Image src={p.image} alt="" fill sizes="56px" className="object-contain p-1" /> : <Package className="w-5 h-5 text-gray-400" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-vn-text line-clamp-2">{p.name}</p>
            <p className="text-sm text-vn-muted">{p.store}, {formatCurrency(p.price)}{p.inStock ? '' : ', esgotado'}</p>
          </div>
          <div className="flex items-center justify-between gap-4 w-full sm:w-auto">
            <div className="sm:text-right">
              <p className="font-bold text-vn-accent">{formatCurrency(p.amount)}</p>
              <p className="text-sm text-vn-muted">{formatRate(p.rate)} por venda</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => copy(p)}>
              {copied === p.id ? <Check className="w-4 h-4 text-green-700 dark:text-green-300" /> : <Copy className="w-4 h-4" />}
              {copied === p.id ? 'Copiado' : 'Copiar link'}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
