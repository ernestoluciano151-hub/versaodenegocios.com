import type { Metadata } from 'next'
import { GraduationCap } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'

// Fora do Google enquanto não houver nada publicado.
export const metadata: Metadata = { title: 'Cursos', robots: { index: false, follow: true } }

export default function Page() {
  return <EmptySection title="Cursos" icon={GraduationCap} />
}
