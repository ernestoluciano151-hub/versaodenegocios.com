export const dynamic = 'force-dynamic'
import Link from 'next/link'
import { MAIN_STORE_ID, productsOfStore } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'
import { TopBar } from '@/components/admin/TopBar'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import { AlertTriangle, Package } from 'lucide-react'

export const metadata = { title: 'Stock' }

async function getStockData(filter?: string) {
  // Always fetch all active products — filter in memory so 'low' uses each
  // product's own minStock rather than a hardcoded threshold.
  const [allProducts, movements] = await Promise.all([
    prisma.product.findMany({
      where: { AND: [productsOfStore(MAIN_STORE_ID)], kind: 'physical', active: true },
      select: { id: true, name: true, brand: true, sku: true, stock: true, minStock: true, images: true, category: { select: { name: true } } },
      orderBy: { stock: 'asc' },
    }),
    prisma.inventoryMovement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { product: { select: { name: true, sku: true } } },
    }),
  ])
  const lowStock = allProducts.filter(p => p.stock > 0 && p.stock <= p.minStock)
  const outOfStock = allProducts.filter(p => p.stock === 0)
  const products = filter === 'low' ? lowStock : filter === 'out' ? outOfStock : allProducts
  return { products, allProducts, lowStock, outOfStock, movements }
}

export default async function StockPage({ searchParams }: { searchParams: Promise<{ filter?: string }> }) {
  const { filter } = await searchParams
  const { products, allProducts, lowStock, outOfStock, movements } = await getStockData(filter)

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <TopBar title="Stock" />
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
            <Package className="w-5 h-5 text-vn-muted mb-1" />
            <p className="text-2xl font-bold text-vn-text">{allProducts.length}</p>
            <p className="text-xs text-vn-muted">Produtos Activos</p>
          </div>
          <div className="bg-orange-500/10 rounded-xl border border-orange-500/40 p-4">
            <AlertTriangle className="w-5 h-5 text-vn-accent mb-1" />
            <p className="text-2xl font-bold text-vn-accent">{lowStock.length}</p>
            <p className="text-xs text-vn-accent">Stock baixo</p>
          </div>
          <div className="bg-red-500/10 rounded-xl border border-red-500/30 p-4">
            <AlertTriangle className="w-5 h-5 text-red-700 dark:text-red-300 mb-1" />
            <p className="text-2xl font-bold text-red-700 dark:text-red-300">{outOfStock.length}</p>
            <p className="text-xs text-red-700 dark:text-red-300">Esgotados</p>
          </div>
          <div className="bg-vn-solid rounded-3xl border border-vn-border p-4">
            <Package className="w-5 h-5 text-vn-muted mb-1" />
            <p className="text-2xl font-bold text-vn-text">{allProducts.reduce((s, p) => s + p.stock, 0)}</p>
            <p className="text-xs text-vn-muted">Total Unidades</p>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Stock table */}
          <div className="lg:col-span-2 bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-4 py-3 border-b border-vn-border flex gap-2">
              {[
                { value: '', label: 'Todos' },
                { value: 'low', label: 'Stock baixo' },
                { value: 'out', label: 'Esgotados' },
              ].map(opt => (
                <Link
                  key={opt.value}
                  href={`/admin/stock${opt.value ? `?filter=${opt.value}` : ''}`}
                  className={`px-3 py-1.5 text-xs rounded-full font-medium transition-colors ${filter === opt.value || (!filter && !opt.value) ? 'bg-orange-500 text-vn-ink' : 'bg-vn-hover text-vn-muted hover:bg-vn-border'}`}
                >
                  {opt.label}
                </Link>
              ))}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-vn-border bg-vn-hover">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Produto</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">SKU</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Stock</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Mínimo</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vn-border">
                  {products.map((p) => {
                    const status = p.stock === 0 ? 'out' : p.stock <= p.minStock ? 'low' : 'ok'
                    return (
                      <tr key={p.id} className="hover:bg-vn-hover">
                        <td className="py-3 px-4">
                          <Link href={`/admin/produtos/${p.id}`} className="font-medium text-vn-text hover:text-vn-accent text-sm block truncate max-w-[200px]">
                            {p.name}
                          </Link>
                          <span className="text-xs text-vn-muted">{p.brand} · {p.category.name}</span>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-vn-muted">{p.sku}</td>
                        <td className="py-3 px-4 font-bold text-vn-text">{p.stock}</td>
                        <td className="py-3 px-4 text-vn-muted">{p.minStock}</td>
                        <td className="py-3 px-4">
                          <Badge variant={status === 'out' ? 'destructive' : status === 'low' ? 'warning' : 'success'}>
                            {status === 'out' ? 'Esgotado' : status === 'low' ? 'Stock baixo' : 'OK'}
                          </Badge>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {products.length === 0 && <p className="text-center py-10 text-vn-muted text-sm">Nenhum produto</p>}
            </div>
          </div>

          {/* Recent movements */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-4 py-3 border-b border-vn-border">
              <h3 className="font-semibold text-vn-text text-sm">Últimos Movimentos</h3>
            </div>
            <ul className="divide-y divide-vn-border">
              {movements.map((m) => (
                <li key={m.id} className="px-4 py-3">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-sm font-medium text-vn-text truncate max-w-[140px]">{m.product.name}</span>
                    <Badge variant={m.type === 'in' ? 'success' : m.type === 'out' ? 'destructive' : 'secondary'} className="text-xs">
                      {m.type === 'in' ? '+' : m.type === 'out' ? '-' : '~'}{m.quantity}
                    </Badge>
                  </div>
                  <p className="text-xs text-vn-muted">{m.reference ?? m.type} · {formatDate(m.createdAt)}</p>
                </li>
              ))}
              {movements.length === 0 && <p className="px-4 py-6 text-sm text-vn-muted">Sem movimentos</p>}
            </ul>
          </div>
        </div>
      </div>
    </div>
  )
}
