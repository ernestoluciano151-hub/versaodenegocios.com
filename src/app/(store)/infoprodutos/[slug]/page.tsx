import type { Metadata } from 'next'
import { DigitalPage, digitalMetadata } from '@/components/courses/DigitalPage'

export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ slug: string }>; searchParams: Promise<{ aula?: string | string[] }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return digitalMetadata('download', (await params).slug)
}

export default async function Page({ params, searchParams }: Props) {
  const { aula } = await searchParams
  return <DigitalPage kind="download" slug={(await params).slug} aula={typeof aula === 'string' ? aula : ''} />
}
