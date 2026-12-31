export interface MyStore {
  id: string
  slug: string
  name: string
  description: string | null
  logo: string | null
  phone: string | null
  nif: string | null
  address: string | null
  onlyDigital: boolean
  status: 'pending' | 'active' | 'rejected' | 'suspended'
  reason: string | null
  balance: number | string
  pendingBalance: number | string
  totalEarned: number | string
  totalPaid: number | string
  paymentDetails: { iban?: string; holder?: string } | null
}

export interface StoreOverview {
  store: MyStore | null
  feeRate: number
  stats?: { onSale: number; inReview: number; toPrepare: number; affiliates: number; sales: number; awaitingAmount: number }
}

export interface Category { id: string; name: string }

export type Tab = 'resumo' | 'produtos' | 'cursos' | 'encomendas' | 'afiliados' | 'comissoes' | 'dinheiro' | 'dados'
