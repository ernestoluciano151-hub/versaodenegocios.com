import type { Metadata } from 'next'
import { Clapperboard } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'

// Fora do Google enquanto não houver nada publicado.
export const metadata: Metadata = { title: 'Painel de produtor', robots: { index: false, follow: true } }

export default function Page() {
  return <EmptySection title="Painel de produtor" icon={Clapperboard} />
}
