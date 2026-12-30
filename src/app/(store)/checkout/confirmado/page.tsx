export const dynamic = 'force-dynamic'
import { Suspense } from 'react'
import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { OrderConfirmed } from './OrderConfirmed'

export const metadata: Metadata = { title: 'Encomenda recebida' }

export default async function EncomendaRecebidaPage() {
  const [accounts, social] = await Promise.all([
    prisma.bankAccount
      .findMany({
        where: { active: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        select: { id: true, bankName: true, accountHolder: true, iban: true, nib: true, accountNumber: true, swift: true, notes: true },
      })
      .catch(() => []),
    prisma.socialSettings.findFirst({ select: { whatsapp: true } }).catch(() => null),
  ])

  return (
    <Suspense fallback={null}>
      <OrderConfirmed accounts={accounts} whatsappUrl={social?.whatsapp || 'https://wa.me/244936902736'} />
    </Suspense>
  )
}
