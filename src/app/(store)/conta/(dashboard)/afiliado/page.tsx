'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  Users, Link2, Copy, TrendingUp, DollarSign, MousePointerClick,
  CheckCircle, Clock, QrCode, Plus, X, Loader2, AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { isValidIban, PAYOUT_METHODS, payoutMethodLabel, type PayoutDetails } from '@/lib/affiliate/payout'
import { formatCurrency } from '@/lib/utils'

// ---- Types ----

type CommissionStatus = 'pending' | 'approved' | 'paid' | 'cancelled'
type PayoutStatus = 'pending' | 'approved' | 'paid' | 'rejected'

interface Commission {
  id: string
  amount: number
  rate: number
  status: CommissionStatus
  createdAt: string
}

interface PayoutRequest {
  id: string
  amount: number
  method?: string
  notes?: string | null
  status: PayoutStatus
  createdAt: string
}

interface AffiliateLink {
  id: string
  name: string
  slug: string
  url: string
  clicks: number
  conversions: number
  createdAt: string
}

interface Affiliate {
  id: string
  code: string
  link: string
  qrCode?: string | null
  status: string
  commissionType: string
  commissionRate: number
  totalClicks: number
  totalSales: number
  totalEarned: number
  totalPaid: number
  balance: number
  pendingBalance: number
  /** Comissões de encomendas ainda por entregar */
  awaitingAmount: number
  paymentDetails?: PayoutDetails | null
  commissions: Commission[]
  payoutRequests: PayoutRequest[]
  links: AffiliateLink[]
}

// ---- Constants ----

const AFFILIATE_STATUS_LABELS: Record<string, string> = {
  pending:   'Pendente de aprovação',
  active:    'Activo',
  inactive:  'Inactivo',
  suspended: 'Suspenso',
}

const COMMISSION_STATUS_COLORS: Record<CommissionStatus, string> = {
  pending:   'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
  approved:  'bg-green-500/15 text-green-700 dark:text-green-300',
  paid:      'bg-green-500/15 text-green-700 dark:text-green-300',
  cancelled: 'bg-red-500/15 text-red-700 dark:text-red-300',
}

const COMMISSION_STATUS_LABELS: Record<CommissionStatus, string> = {
  pending:   'À espera da entrega',
  approved:  'Confirmada',
  paid:      'Paga',
  cancelled: 'Anulada',
}

const PAYOUT_STATUS_COLORS: Record<PayoutStatus, string> = {
  pending:  'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300',
  approved: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  paid:     'bg-green-500/15 text-green-700 dark:text-green-300',
  rejected: 'bg-red-500/15 text-red-700 dark:text-red-300',
}

const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  pending:  'A tratar',
  approved: 'A tratar',
  paid:     'Pago',
  rejected: 'Recusado',
}

type Tab = 'dashboard' | 'links' | 'comissoes' | 'pagamentos'

// ---- Main component ----

export default function AfiliadoPage() {
  const [affiliate, setAffiliate] = useState<Affiliate | null | undefined>(undefined)
  const [applying, setApplying] = useState(false)
  const [activeTab, setActiveTab] = useState<Tab>('dashboard')
  const [copied, setCopied] = useState(false)
  const [showPayoutModal, setShowPayoutModal] = useState(false)
  const [payoutAmount, setPayoutAmount] = useState('')
  const [payoutMethod, setPayoutMethod] = useState('')
  const [payoutIban, setPayoutIban] = useState('')
  const [payoutHolder, setPayoutHolder] = useState('')
  const [payoutError, setPayoutError] = useState('')
  const [submittingPayout, setSubmittingPayout] = useState(false)
  const [showLinkForm, setShowLinkForm] = useState(false)
  const [newLinkName, setNewLinkName] = useState('')
  const [newLinkTarget, setNewLinkTarget] = useState<'homepage' | 'product' | 'category'>('homepage')
  const [newLinkUrl, setNewLinkUrl] = useState('')
  const [linkError, setLinkError] = useState('')
  const [creatingLink, setCreatingLink] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/conta/affiliate')
      if (!res.ok) { setAffiliate(null); return }
      const data = await res.json()
      // API returns null when no affiliate exists
      setAffiliate(data && typeof data === 'object' && !data.error ? data : null)
    } catch {
      setAffiliate(null)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function apply() {
    setApplying(true)
    try {
      await fetch('/api/conta/affiliate', { method: 'POST' })
      await load()
    } finally {
      setApplying(false)
    }
  }

  function copyLink() {
    if (!affiliate?.link) return
    navigator.clipboard.writeText(affiliate.link)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function openPayout() {
    setPayoutError('')
    setPayoutIban(affiliate?.paymentDetails?.iban ?? '')
    setPayoutHolder(affiliate?.paymentDetails?.holder ?? '')
    setShowPayoutModal(true)
  }

  async function requestPayout() {
    if (!payoutAmount || Number(payoutAmount) <= 0) return
    if (payoutMethod === 'bank_transfer' && !isValidIban(payoutIban)) {
      setPayoutError('O IBAN não está certo. Tem de começar por AO06 e ter 25 caracteres.')
      return
    }
    setSubmittingPayout(true)
    setPayoutError('')
    try {
      const res = await fetch('/api/conta/affiliate/payout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: Number(payoutAmount), method: payoutMethod, details: { iban: payoutIban, holder: payoutHolder } }),
      })
      if (res.ok) {
        await load()
        setShowPayoutModal(false)
        setPayoutAmount('')
        setPayoutMethod('')
      } else {
        const data = await res.json().catch(() => null)
        setPayoutError(data?.error ?? 'Não conseguimos registar o pedido. Tente de novo.')
      }
    } finally {
      setSubmittingPayout(false)
    }
  }

  async function createLink() {
    if (!newLinkName.trim()) return
    setCreatingLink(true)
    setLinkError('')
    try {
      const res = await fetch('/api/conta/affiliate/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newLinkName, targetType: newLinkTarget, url: newLinkUrl }),
      })
      if (res.ok) {
        await load()
        setShowLinkForm(false)
        setNewLinkName('')
        setNewLinkUrl('')
      } else {
        const data = await res.json().catch(() => null)
        setLinkError(data?.error ?? 'Não conseguimos criar o link. Tente de novo.')
      }
    } finally {
      setCreatingLink(false)
    }
  }

  // ---- Loading state ----
  if (affiliate === undefined) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-24 bg-vn-hover rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  // ---- No affiliate — join CTA ----
  if (!affiliate) {
    return (
      <div className="space-y-6">
        <h1 className="text-xl font-bold text-vn-text">Programa de Afiliados</h1>
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-8 text-center max-w-lg mx-auto">
          <div className="w-16 h-16 bg-orange-500/15 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Users className="w-8 h-8 text-vn-accent" />
          </div>
          <h2 className="text-lg font-semibold text-vn-text mb-2">Ganhe comissão com as vendas que traz</h2>
          <p className="text-vn-muted text-sm mb-6">
            Recebe um link só seu. Quando alguém compra através dele, ganha uma comissão.
          </p>
          <Button
            onClick={apply}
            disabled={applying}
            className="w-full"
          >
            {applying ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> A candidatar...</> : 'Quero ser afiliado'}
          </Button>
          <p className="text-xs text-vn-muted mt-3">Analisamos a sua candidatura e avisamos nesta página.</p>
        </div>
      </div>
    )
  }

  const balance = Number(affiliate.balance)
  const canAskPayout = affiliate.status === 'active' && balance > 0
  const conversionRate = affiliate.totalClicks > 0
    ? ((affiliate.totalSales / affiliate.totalClicks) * 100).toFixed(1)
    : '0.0'

  const TABS: { id: Tab; label: string }[] = [
    { id: 'dashboard',  label: 'Resumo' },
    { id: 'links',      label: 'Links' },
    { id: 'comissoes',  label: 'Comissões' },
    { id: 'pagamentos', label: 'Pagamentos' },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-vn-text">Programa de Afiliados</h1>
        <span className={`text-xs px-3 py-1 rounded-full font-medium ${
          affiliate.status === 'active'    ? 'bg-green-500/15 text-green-700 dark:text-green-300' :
          affiliate.status === 'pending'   ? 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300' :
          affiliate.status === 'suspended' ? 'bg-red-500/15 text-red-700 dark:text-red-300' :
                                             'bg-vn-hover text-vn-muted'
        }`}>
          {AFFILIATE_STATUS_LABELS[affiliate.status] ?? affiliate.status}
        </span>
      </div>

      {affiliate.status === 'pending' && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 text-sm text-yellow-700 dark:text-yellow-300 flex items-center gap-2">
          <Clock className="w-4 h-4 flex-shrink-0" />
          A sua candidatura está a ser analisada. Avisamos nas suas notificações quando for aprovada.
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-vn-hover rounded-xl p-1 w-full overflow-x-auto">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex-1 min-w-max px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
              activeTab === tab.id
                ? 'bg-vn-solid text-vn-text shadow-sm'
                : 'text-vn-muted hover:text-vn-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab: Dashboard */}
      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          {/* 4 stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { icon: DollarSign, label: 'Total ganho', value: formatCurrency(Number(affiliate.totalEarned)), color: 'text-vn-accent bg-orange-500/10' },
              { icon: MousePointerClick, label: 'Cliques', value: affiliate.totalClicks, color: 'text-blue-700 dark:text-blue-300 bg-blue-500/10' },
              { icon: TrendingUp, label: 'Vendas', value: affiliate.totalSales, color: 'text-green-700 dark:text-green-300 bg-green-500/10' },
              { icon: CheckCircle, label: 'Vendas por clique', value: `${conversionRate}%`, color: 'text-purple-700 dark:text-purple-300 bg-purple-500/10' },
            ].map(stat => (
              <div key={stat.label} className="bg-vn-solid rounded-3xl border border-vn-border p-4">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-2 ${stat.color}`}>
                  <stat.icon className="w-4 h-4" />
                </div>
                <p className="text-xs text-vn-muted">{stat.label}</p>
                <p className="text-lg font-bold text-vn-text">{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Balance progress */}
          {affiliate.status === 'active' && (
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-vn-text text-sm">Saldo disponível</h3>
                <Button
                  size="sm"
                  onClick={openPayout}
                  disabled={!canAskPayout}
                  className="bg-orange-500 hover:bg-orange-400 text-vn-ink text-xs"
                >
                  Pedir pagamento
                </Button>
              </div>
              <p className="text-2xl font-bold text-vn-accent mb-3">
                {formatCurrency(balance)}
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
                {[
                  { label: 'À espera da entrega', value: affiliate.awaitingAmount },
                  { label: 'Pagamentos a tratar', value: affiliate.pendingBalance },
                  { label: 'Já recebido', value: affiliate.totalPaid },
                ].map(row => (
                  <div key={row.label} className="flex sm:block justify-between bg-vn-hover rounded-2xl px-4 py-2.5">
                    <dt className="text-vn-muted">{row.label}</dt>
                    <dd className="font-semibold text-vn-text">{formatCurrency(Number(row.value))}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-vn-muted mt-3">
                {balance < 0
                  ? 'Uma encomenda já paga foi cancelada ou devolvida. O valor é descontado nas próximas comissões.'
                  : 'A comissão entra no saldo quando a encomenda é entregue ao cliente.'}
              </p>
            </div>
          )}

          {/* Main affiliate link */}
          {affiliate.status === 'active' && (
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-5">
              <h3 className="font-semibold text-vn-text mb-3 flex items-center gap-2">
                <Link2 className="w-4 h-4 text-vn-accent" /> Link Principal de Afiliado
              </h3>
              <div className="flex items-center gap-2 bg-vn-hover border border-vn-border rounded-lg px-3 py-2">
                <span className="text-sm text-vn-text flex-1 truncate">{affiliate.link}</span>
                <Button size="sm" variant="outline" onClick={copyLink} className="flex-shrink-0">
                  {copied ? <CheckCircle className="w-4 h-4 text-green-700 dark:text-green-300" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copiado!' : 'Copiar'}
                </Button>
              </div>
              <p className="text-xs text-vn-muted mt-2">Código: <strong>{affiliate.code}</strong></p>
            </div>
          )}
        </div>
      )}

      {/* Tab: Links */}
      {activeTab === 'links' && (
        <div className="space-y-4">
          {/* QR Code */}
          {affiliate.qrCode && (
            <div className="bg-vn-solid rounded-3xl border border-vn-border p-5 flex items-center gap-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={affiliate.qrCode} alt="QR Code de Afiliado" className="w-24 h-24 rounded-lg border border-vn-border" />
              <div>
                <h3 className="font-semibold text-vn-text flex items-center gap-2 mb-1">
                  <QrCode className="w-4 h-4 text-vn-accent" /> QR Code
                </h3>
                <p className="text-sm text-vn-muted">Imprima ou mostre este código. Quem o ler com o telemóvel entra pelo seu link.</p>
              </div>
            </div>
          )}

          {/* Main link */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border p-5">
            <h3 className="font-semibold text-vn-text mb-3 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-vn-accent" /> O seu link
            </h3>
            <div className="flex items-center gap-2 bg-vn-hover border border-vn-border rounded-lg px-3 py-2">
              <span className="text-sm text-vn-text flex-1 truncate">{affiliate.link}</span>
              <Button size="sm" variant="outline" onClick={copyLink} className="flex-shrink-0">
                {copied ? <CheckCircle className="w-4 h-4 text-green-700 dark:text-green-300" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copiado!' : 'Copiar'}
              </Button>
            </div>
          </div>

          {/* Custom links */}
          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-5 py-4 border-b border-vn-border flex items-center justify-between">
              <h3 className="font-semibold text-vn-text">Os seus links</h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowLinkForm(!showLinkForm)}
                className="text-xs"
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Novo Link
              </Button>
            </div>

            {showLinkForm && (
              <div className="p-4 border-b border-vn-border bg-orange-500/10 space-y-3">
                <div className="grid sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs text-vn-muted mb-1 block">Nome do Link</label>
                    <input
                      value={newLinkName}
                      onChange={e => setNewLinkName(e.target.value)}
                      placeholder="Ex: Instagram Bio"
                      className="w-full text-sm border border-vn-border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-vn-muted mb-1 block">Destino</label>
                    <select
                      value={newLinkTarget}
                      onChange={e => setNewLinkTarget(e.target.value as 'homepage' | 'product' | 'category')}
                      className="w-full text-sm border border-vn-border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    >
                      <option value="homepage">Página Inicial</option>
                      <option value="product">Produto</option>
                      <option value="category">Categoria</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-vn-muted mb-1 block">URL (opcional)</label>
                    <input
                      value={newLinkUrl}
                      onChange={e => setNewLinkUrl(e.target.value)}
                      placeholder="/produtos/nome-do-produto"
                      className="w-full text-sm border border-vn-border rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </div>
                {linkError && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{linkError}</p>}
                <div className="flex items-center justify-end gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setShowLinkForm(false)}>Cancelar</Button>
                  <Button
                    size="sm"
                    onClick={createLink}
                    disabled={creatingLink || !newLinkName.trim()}
                   
                  >
                    {creatingLink ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Criar Link'}
                  </Button>
                </div>
              </div>
            )}

            <div className="divide-y divide-vn-border">
              {(affiliate.links ?? []).length === 0 ? (
                <p className="text-center py-8 text-vn-muted text-sm">Sem links personalizados.</p>
              ) : (affiliate.links ?? []).map(link => (
                <div key={link.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-vn-text">{link.name}</p>
                    <p className="text-xs text-vn-muted truncate">{link.url}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-vn-muted flex-shrink-0">
                    <span>{link.clicks} cliques</span>
                    <span>{link.conversions} vendas</span>
                    <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(link.url) }}>
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab: Comissões */}
      {activeTab === 'comissoes' && (
        <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
          <div className="px-5 py-4 border-b border-vn-border">
            <h3 className="font-semibold text-vn-text">Histórico de Comissões</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-vn-border bg-vn-hover">
                <tr>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Data</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Valor</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Taxa</th>
                  <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-vn-border">
                {affiliate.commissions.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-vn-muted text-sm">
                      Ainda não tem comissões.
                    </td>
                  </tr>
                ) : affiliate.commissions.map(c => (
                  <tr key={c.id} className="hover:bg-vn-hover">
                    <td className="py-3 px-4 text-xs text-vn-muted">
                      {new Date(c.createdAt).toLocaleDateString('pt-AO')}
                    </td>
                    <td className="py-3 px-4 font-bold text-green-700 dark:text-green-300">
                      +{formatCurrency(Number(c.amount))}
                    </td>
                    <td className="py-3 px-4 text-vn-muted">{c.rate}%</td>
                    <td className="py-3 px-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${COMMISSION_STATUS_COLORS[c.status]}`}>
                        {COMMISSION_STATUS_LABELS[c.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab: Pagamentos */}
      {activeTab === 'pagamentos' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={openPayout}
              disabled={!canAskPayout}
              className="bg-orange-500 hover:bg-orange-400 text-vn-ink"
            >
              <Plus className="w-4 h-4 mr-1" /> Pedir pagamento
            </Button>
          </div>

          <div className="bg-vn-solid rounded-3xl border border-vn-border overflow-hidden">
            <div className="px-5 py-4 border-b border-vn-border">
              <h3 className="font-semibold text-vn-text">Histórico de Pagamentos</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-vn-border bg-vn-hover">
                  <tr>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Data</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Valor</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Método</th>
                    <th className="text-left py-3 px-4 text-xs font-semibold text-vn-muted uppercase">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vn-border">
                  {(affiliate.payoutRequests ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-10 text-center text-vn-muted text-sm">
                        Sem pedidos de pagamento.
                      </td>
                    </tr>
                  ) : (affiliate.payoutRequests ?? []).map(p => (
                    <tr key={p.id} className="hover:bg-vn-hover">
                      <td className="py-3 px-4 text-xs text-vn-muted">
                        {new Date(p.createdAt).toLocaleDateString('pt-AO')}
                      </td>
                      <td className="py-3 px-4 font-bold text-vn-text">
                        {formatCurrency(Number(p.amount))}
                      </td>
                      <td className="py-3 px-4 text-vn-muted text-xs">{payoutMethodLabel(p.method)}</td>
                      <td className="py-3 px-4">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${PAYOUT_STATUS_COLORS[p.status]}`}>
                          {PAYOUT_STATUS_LABELS[p.status]}
                        </span>
                        {p.status === 'rejected' && p.notes && <p className="text-xs text-vn-muted mt-1">{p.notes}</p>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Payout modal */}
      {showPayoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowPayoutModal(false)} />
          <div className="relative bg-vn-solid rounded-3xl shadow-2xl p-6 w-full max-w-md">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-vn-text text-lg">Pedir pagamento</h3>
              <button
                onClick={() => setShowPayoutModal(false)}
                className="p-1.5 hover:bg-vn-hover rounded-lg text-vn-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-orange-500/10 rounded-xl p-3 mb-4 flex items-center gap-2 text-sm text-vn-accent">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              Saldo disponível: <strong>{formatCurrency(balance)}</strong>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-sm text-vn-text font-medium mb-1 block">Quanto quer receber (Kz)</label>
                <input
                  type="number"
                  value={payoutAmount}
                  onChange={e => setPayoutAmount(e.target.value)}
                  placeholder="Ex: 5000"
                  className="w-full text-sm border border-vn-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>
              <div>
                <label className="text-sm text-vn-text font-medium mb-1 block">Como quer receber</label>
                <select
                  value={payoutMethod}
                  onChange={e => setPayoutMethod(e.target.value)}
                  className="w-full text-sm border border-vn-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="">Escolha</option>
                  {Object.entries(PAYOUT_METHODS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              {payoutMethod === 'bank_transfer' && (
                <>
                  <div>
                    <label htmlFor="payout-iban" className="text-sm text-vn-text font-medium mb-1 block">IBAN</label>
                    <input
                      id="payout-iban"
                      value={payoutIban}
                      onChange={e => setPayoutIban(e.target.value)}
                      placeholder="AO06 0000 0000 0000 0000 0000 0"
                      autoComplete="off"
                      className="w-full text-sm border border-vn-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="payout-holder" className="text-sm text-vn-text font-medium mb-1 block">Nome do titular</label>
                    <input
                      id="payout-holder"
                      value={payoutHolder}
                      onChange={e => setPayoutHolder(e.target.value)}
                      className="w-full text-sm border border-vn-border rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                </>
              )}
            </div>

            {payoutError && <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-300">{payoutError}</p>}

            <div className="flex gap-2 mt-5">
              <Button variant="outline" className="flex-1" onClick={() => setShowPayoutModal(false)}>
                Cancelar
              </Button>
              <Button
                className="flex-1 bg-orange-500 hover:bg-orange-400 text-vn-ink"
                onClick={requestPayout}
                disabled={submittingPayout || !payoutMethod || !payoutAmount || Number(payoutAmount) <= 0 || (payoutMethod === 'bank_transfer' && (!payoutIban || !payoutHolder.trim()))}
              >
                {submittingPayout ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Pedir
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
