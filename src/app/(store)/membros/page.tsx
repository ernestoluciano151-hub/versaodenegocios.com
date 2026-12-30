import type { Metadata } from 'next'
import { CirclePlay } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'

// Fora do Google enquanto não houver nada publicado.
export const metadata: Metadata = { title: 'Área de membros', robots: { index: false, follow: true } }

export default function Page() {
  return <EmptySection title="Área de membros" icon={CirclePlay} />
}
