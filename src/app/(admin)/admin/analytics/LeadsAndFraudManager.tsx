'use client'
import { useState, useEffect, useCallback } from 'react'
import { AlertTriangle, Eye, TrendingUp, RefreshCw, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'

interface FraudFlag {
  id: string
  reason: string
  riskLevel: string
  details: Record<string, unknown> | null
  resolved: boolean
  createdAt: string
  customer: { id: string; name: string; email: string }
}

interface Lead {
  id: string
  event: string
  metadata: Record<string, unknown> | null
  createdAt: string
  customer: { name: string; email: string } | null
  product: { name: string; slug: string } | null
}

interface ViewEntry {
  id: string
  viewedAt: string
  customer: { name: string; email: string } | null
  product: { name: string; slug: string }
}

const RISK_COLORS: Record<string, string> = {
  low: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
  medium: 'bg-orange-500/15 text-vn-accent',
  high: 'bg-red-500/15 text-red-700 dark:text-red-300',
}

export function LeadsAndFraudManager() {
  const [fraudFlags, setFraudFlags] = useState<FraudFlag[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [views, setViews] = useState<ViewEntry[]>([])
  const [loading, setLoading] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const [f, l, v] = await Promise.all([
      fetch('/api/admin/fraud-flags').then(r => r.json()),
      fetch('/api/admin/leads').then(r => r.json()),
      fetch('/api/admin/view-history').then(r => r.json()),
    ])
    setFraudFlags(f)
    setLeads(l)
    setViews(v)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function resolveFlag(id: string) {
    await fetch('/api/admin/fraud-flags', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, resolved: true }) })
    load()
  }

  return (
    <Tabs defaultValue="fraud">
      <div className="flex items-center justify-between mb-4">
        <TabsList>
          <TabsTrigger value="fraud"><AlertTriangle className="w-4 h-4 mr-1" />Fraude ({fraudFlags.filter(f => !f.resolved).length})</TabsTrigger>
          <TabsTrigger value="leads"><TrendingUp className="w-4 h-4 mr-1" />Leads ({leads.length})</TabsTrigger>
          <TabsTrigger value="views"><Eye className="w-4 h-4 mr-1" />Visualizações ({views.length})</TabsTrigger>
        </TabsList>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      {/* Fraud Flags */}
      <TabsContent value="fraud">
        <div className="space-y-3">
          {fraudFlags.length === 0 ? (
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-10 text-center text-vn-muted">Nada suspeito.</div>
          ) : fraudFlags.map(f => (
            <div key={f.id} className={`bg-vn-solid rounded-3xl border p-4 flex items-start gap-4 ${f.resolved ? 'border-vn-border opacity-60' : 'border-red-500/30'}`}>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${RISK_COLORS[f.riskLevel] ?? 'bg-vn-hover text-vn-muted'}`}>
                    {f.riskLevel.toUpperCase()}
                  </span>
                  <span className="text-xs text-vn-muted">{new Date(f.createdAt).toLocaleDateString('pt-PT')}</span>
                  {f.resolved && <span className="text-xs bg-green-500/15 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">Resolvido</span>}
                </div>
                <p className="font-medium text-vn-text text-sm">{f.reason}</p>
                <p className="text-xs text-vn-muted">{f.customer.name} · {f.customer.email}</p>
                {f.details && <pre className="text-xs text-vn-muted mt-1 overflow-x-auto">{JSON.stringify(f.details, null, 2)}</pre>}
              </div>
              {!f.resolved && (
                <Button size="sm" onClick={() => resolveFlag(f.id)} className="bg-green-500 hover:bg-green-600 text-white flex-shrink-0">
                  <CheckCircle className="w-4 h-4 mr-1" /> Resolver
                </Button>
              )}
            </div>
          ))}
        </div>
      </TabsContent>

      {/* Leads */}
      <TabsContent value="leads">
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-vn-hover border-b border-vn-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Evento</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Cliente</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Produto</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vn-border">
              {leads.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-vn-muted">Nenhum lead registado.</td></tr>
              ) : leads.map(l => (
                <tr key={l.id} className="hover:bg-vn-hover">
                  <td className="px-4 py-3"><span className="px-2 py-0.5 bg-blue-500/15 text-blue-700 dark:text-blue-300 rounded text-xs font-medium">{l.event}</span></td>
                  <td className="px-4 py-3 text-vn-muted">{l.customer?.name ?? <span className="text-vn-muted">Anónimo</span>}</td>
                  <td className="px-4 py-3 text-vn-muted">{l.product?.name ?? '-'}</td>
                  <td className="px-4 py-3 text-vn-muted text-xs">{new Date(l.createdAt).toLocaleDateString('pt-PT')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TabsContent>

      {/* View History */}
      <TabsContent value="views">
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-vn-hover border-b border-vn-border">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Produto</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Cliente</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-vn-muted">Visto em</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vn-border">
              {views.length === 0 ? (
                <tr><td colSpan={3} className="px-4 py-8 text-center text-vn-muted">Sem histórico de visualizações.</td></tr>
              ) : views.map(v => (
                <tr key={v.id} className="hover:bg-vn-hover">
                  <td className="px-4 py-3 font-medium text-vn-text">{v.product.name}</td>
                  <td className="px-4 py-3 text-vn-muted">{v.customer?.name ?? <span className="text-vn-muted">Anónimo</span>}</td>
                  <td className="px-4 py-3 text-vn-muted text-xs">{new Date(v.viewedAt).toLocaleString('pt-PT')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </TabsContent>
    </Tabs>
  )
}
