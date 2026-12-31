import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { PrintButton } from '@/components/courses/ClassroomActions'
import { durationLabel } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = { title: 'Certificado', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

/** Certificado de participação. Quem tiver o código pode confirmar que é verdadeiro. */
export default async function CertificadoPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params
  const c = await prisma.certificate.findUnique({ where: { code: code.toUpperCase() } })
  if (!c) notFound()
  return (
    <div className="max-w-4xl mx-auto px-4 py-8 md:py-12">
      <article className="vn-certificate rounded-3xl bg-white text-slate-900 border-8 border-double border-orange-500 px-6 py-10 sm:px-14 sm:py-14 text-center">
        <Image src="/logo-vidro.png" alt="" width={72} height={72} className="mx-auto rounded-2xl" />
        <p className="mt-3 font-extrabold">VN Commerce</p>
        <h1 className="mt-7 text-2xl sm:text-3xl font-extrabold tracking-tight">Certificado de participação</h1>
        <p className="mt-7 text-slate-600">Certificamos que</p>
        <p className="mt-2 text-3xl sm:text-4xl font-extrabold break-words">{c.customerName}</p>
        <p className="mt-5 text-slate-600">viu todas as aulas do curso</p>
        <p className="mt-2 text-xl sm:text-2xl font-bold break-words">{c.courseName}</p>
        <p className="mt-3 text-slate-600">dado por {c.author}{c.minutes > 0 && `, com ${durationLabel(c.minutes * 60)} de vídeo`}</p>
        <dl className="mt-9 pt-6 border-t border-slate-200 flex flex-wrap justify-center gap-x-12 gap-y-3 text-sm">
          <div><dt className="text-slate-600">Data</dt><dd className="font-bold">{c.issuedAt.toLocaleDateString('pt-AO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Luanda' })}</dd></div>
          <div><dt className="text-slate-600">Código</dt><dd className="font-bold">{c.code}</dd></div>
          <div><dt className="text-slate-600">Confirmar em</dt><dd className="font-bold break-all">vncomerce.com/certificado/{c.code}</dd></div>
        </dl>
      </article>
      <div className="print:hidden flex flex-wrap justify-center gap-3 mt-6"><PrintButton /><Link href="/membros" className="vn-btn-soft">Área de membros</Link></div>
    </div>
  )
}
