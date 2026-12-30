'use client'

import { useState } from 'react'
import { AffiliationsPanel } from './AffiliationsPanel'
import { CommissionsPanel } from './CommissionsPanel'
import { PayoutsPanel } from './PayoutsPanel'
import { Segmented } from './Segmented'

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
      {tab === 'afiliados' && <AffiliationsPanel />}
      {tab === 'comissoes' && <CommissionsPanel />}
      {tab === 'pagamentos' && <PayoutsPanel />}
    </div>
  )
}
