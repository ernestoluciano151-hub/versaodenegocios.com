import type { Metadata } from 'next'
import { BookOpen } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'

// Fora do Google enquanto não houver nada publicado.
export const metadata: Metadata = { title: 'Infoprodutos', robots: { index: false, follow: true } }

export default function Page() {
  return <EmptySection title="Infoprodutos" icon={BookOpen} />
}
