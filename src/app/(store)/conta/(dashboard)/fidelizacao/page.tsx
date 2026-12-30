'use client'
import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'

interface Transaction {
  id: string
  type: string
  points: number
  description: string
  createdAt: string
}

interface LoyaltyData {
  account: {
    points: number
    pointsUsed: number
    tier: string
  }
  transactions: Transaction[]
  config: {
    silverThreshold: number
    goldThreshold: number
    platinumThreshold: number
  }
  tierLabel: string
  nextTier: { name: string; pointsNeeded: number } | null
}

export default function FidelizacaoPage() {
  const [data, setData] = useState<LoyaltyData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/conta/loyalty')
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="h-24 bg-vn-hover rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (!data) return null

  const { account, transactions, config, tierLabel, nextTier } = data
  const tier = account.tier
  const nextThreshold = tier === 'bronze' ? config.silverThreshold
    : tier === 'silver' ? config.goldThreshold
    : tier === 'gold' ? config.platinumThreshold
    : account.points
  const prevThreshold = tier === 'silver' ? config.silverThreshold
    : tier === 'gold' ? config.goldThreshold
    : tier === 'platinum' ? config.platinumThreshold
    : 0
  const progress = tier === 'platinum' ? 100
    : Math.min(100, Math.round(((account.points - prevThreshold) / (nextThreshold - prevThreshold)) * 100))

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-vn-text">Pontos</h1>

      <div className="vn-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-vn-muted">Os seus pontos</p>
          <p className="text-4xl font-extrabold text-vn-text">{account.points.toLocaleString('pt-AO')}</p>
        </div>
        <span className="rounded-full bg-orange-500/15 px-4 py-2 font-semibold text-vn-text">{tierLabel}</span>
      </div>

      {/* Progress to next tier */}
      {nextTier && (
        <div className="bg-vn-solid rounded-3xl border border-vn-border p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-vn-text">Próximo nível: {nextTier.name}</span>
            <span className="text-sm text-vn-muted">{progress}%</span>
          </div>
          <div className="w-full bg-vn-hover rounded-full h-2.5 mb-2">
            <div className="bg-orange-500 h-2.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          <p className="text-xs text-vn-muted">Faltam <strong>{nextTier.pointsNeeded.toLocaleString('pt-AO')} pontos</strong> para o nível {nextTier.name}</p>
        </div>
      )}

      {/* Tiers overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: 'bronze', label: '🥉 Bronze', threshold: 0 },
          { key: 'silver', label: '🥈 Prata', threshold: config.silverThreshold },
          { key: 'gold', label: '🥇 Ouro', threshold: config.goldThreshold },
          { key: 'platinum', label: '💎 Platinum', threshold: config.platinumThreshold },
        ].map(t => (
          <div key={t.key} className={`rounded-xl border-2 p-3 text-center ${tier === t.key ? 'border-orange-500 bg-orange-500/10' : 'border-vn-border'}`}>
            <p className="text-lg mb-1">{t.label.split(' ')[0]}</p>
            <p className="text-xs font-semibold text-vn-text">{t.label.split(' ')[1]}</p>
            <p className="text-xs text-vn-muted mt-1">{t.threshold === 0 ? 'Inicial' : `${t.threshold.toLocaleString('pt-AO')} pts`}</p>
          </div>
        ))}
      </div>

      <div className="vn-card p-5">
        <h2 className="font-semibold text-vn-text mb-2">Como funciona</h2>
        <p className="text-vn-muted">
          Ganha pontos sempre que compra na loja com a sua conta. Ainda não é possível trocar pontos por descontos. Guardamos os que juntar.
        </p>
      </div>

      {/* History */}
      <div className="bg-vn-solid rounded-3xl border border-vn-border">
        <div className="p-4 border-b border-vn-border flex items-center gap-2">
          <Clock className="w-4 h-4 text-vn-muted" />
          <h3 className="font-semibold text-vn-text">Histórico</h3>
        </div>
        <div className="divide-y divide-vn-border">
          {transactions.length === 0 ? (
            <p className="text-center py-8 text-vn-muted text-sm">Ainda não tem pontos.</p>
          ) : (
            transactions.map(t => (
              <div key={t.id} className="flex items-center justify-between p-4">
                <div>
                  <p className="text-sm font-medium text-vn-text">{t.description}</p>
                  <p className="text-xs text-vn-muted">{new Date(t.createdAt).toLocaleDateString('pt-AO')}</p>
                </div>
                <span className={`text-sm font-bold ${t.points > 0 ? 'text-green-700 dark:text-green-300' : 'text-red-700 dark:text-red-300'}`}>
                  {t.points > 0 ? '+' : ''}{t.points}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
