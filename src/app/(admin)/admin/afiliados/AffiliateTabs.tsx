'use client'

import { useState } from 'react'
import { AffiliationsPanel } from '@/components/stores/AffiliationsPanel'
import { CommissionsPanel } from '@/components/stores/CommissionsPanel'
import { PayoutsPanel } from '@/components/stores/PayoutsPanel'
import { Segmented } from '@/components/stores/Segmented'

const TABS = [
  { value: 'afiliados', label: 'Afiliados' },
  { value: 'comissoes', label: 'Comissões' },
  { value: 'pagamentos', label: 'Pagamentos' },
] as const

export function AffiliateTabs() {
  const [tab, setTab] = useState<(typeof TABS)[number]['value']>('afiliados')
  return (
    <div className="space-y-5">
      <Segmented options={TABS} value={tab} onChange={setTab} />
      {tab === 'afiliados' && <AffiliationsPanel api="/api/admin" />}
      {tab === 'comissoes' && <CommissionsPanel api="/api/admin" productHref={(id) => `/admin/produtos/${id}`} />}
      {tab === 'pagamentos' && <PayoutsPanel api="/api/admin/affiliate-payouts" empty="Quando um afiliado pedir para receber, aparece aqui." />}
    </div>
  )
}
