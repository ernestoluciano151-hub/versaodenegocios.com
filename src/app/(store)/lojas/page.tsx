import type { Metadata } from 'next'
import { Store } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'

// Fora do Google enquanto não houver nada publicado.
export const metadata: Metadata = { title: 'Lojas parceiras', robots: { index: false, follow: true } }

export default function Page() {
  return <EmptySection title="Lojas parceiras" icon={Store} />
}
