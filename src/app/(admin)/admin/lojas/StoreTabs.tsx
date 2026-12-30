'use client'

import { useState } from 'react'
import { PayoutsPanel } from '@/components/stores/PayoutsPanel'
import { Segmented } from '@/components/stores/Segmented'
import { ProductReviewPanel } from './ProductReviewPanel'
import { StoresPanel } from './StoresPanel'

const TABS = [
  { value: 'lojas', label: 'Lojas' },
  { value: 'produtos', label: 'Produtos' },
  { value: 'pagamentos', label: 'Pagamentos' },
] as const
type Tab = (typeof TABS)[number]['value']

export function StoreTabs({ initial }: { initial?: string }) {
  const [tab, setTab] = useState<Tab>(TABS.find((t) => t.value === initial)?.value ?? 'lojas')
  const [waiting, setWaiting] = useState<Partial<Record<Tab, number>>>({})
  return (
    <div className="space-y-5">
      <Segmented options={TABS.map((t) => ({ ...t, count: waiting[t.value] }))} value={tab} onChange={setTab} />
      {tab === 'lojas' && <StoresPanel onWaiting={setWaiting} />}
      {tab === 'produtos' && <ProductReviewPanel />}
      {tab === 'pagamentos' && <PayoutsPanel api="/api/admin/store-payouts" empty="Quando uma loja pedir para receber, aparece aqui." />}
    </div>
  )
}
