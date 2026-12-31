import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react'
import { CertificateButton, DoneButton } from '@/components/courses/ClassroomActions'
import { ClassroomProgress, LessonList, WhenFinished } from '@/components/courses/ClassroomProgress'
import { FileList, LessonView } from '@/components/courses/LessonView'
import { getViewer, roleFor } from '@/lib/courses/access'
import { loadClassroom, loadLesson } from '@/lib/courses/classroom'
import { isDigital, productHref } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'

export const metadata: Metadata = { title: 'Área de membros', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

interface Props { params: Promise<{ slug: string }>; searchParams: Promise<{ aula?: string | string[] }> }

/** Sala de aula. O autor e a equipa também a abrem, para rever, mas nada fica registado. */
export default async function SalaPage({ params, searchParams }: Props) {
  const { slug } = await params
  const { aula } = await searchParams
  const viewer = await getViewer()
  if (!viewer.customerId && !viewer.staff) redirect(`/conta/login?callbackUrl=${encodeURIComponent(`/membros/${slug}`)}`)

  const product = await loadClassroom(slug)
  const role = product && await roleFor(viewer, product.id)
  if (!product || !role) {
    const buy = product?.active && isDigital(product.kind) ? productHref(product.kind, product.slug) : null
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <Lock className="w-10 h-10 mx-auto mb-5 text-vn-accent" aria-hidden />
        <h1 className="vn-title mb-2">Isto não está na sua área de membros</h1>
        <p className="text-vn-muted mb-7">Se já pagou, o acesso abre quando confirmarmos o pagamento. Confirme também se entrou com a conta com que comprou.</p>
        <div className="flex flex-wrap justify-center gap-3">
          {buy && <Link href={buy} className="vn-btn">Ver na loja</Link>}
          <Link href="/membros" className="vn-btn-soft">A minha área de membros</Link>
        </div>
      </div>
    )
  }

  const review = role === 'autor' && <p role="status" className="rounded-2xl border border-orange-500/40 bg-orange-500/10 px-4 py-3 text-sm text-vn-text">Está a ver isto como autor ou equipa. É assim que o vê quem comprou.</p>
  const back = <Link href={role === 'aluno' ? '/membros' : viewer.staff ? '/admin/cursos' : '/conta/loja?aba=cursos'} className="inline-flex items-center gap-1.5 text-sm font-semibold text-vn-accent hover:underline"><ArrowLeft className="w-4 h-4" aria-hidden />{role === 'aluno' ? 'Área de membros' : 'Voltar ao painel'}</Link>

  if (product.kind === 'download') {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 md:py-10 space-y-6">
        {back}{review}
        <header><h1 className="text-3xl font-extrabold tracking-tight text-vn-text break-words">{product.name}</h1><p className="text-vn-muted mt-1">{product.digital?.author}</p></header>
        {product.files.length > 0 ? <FileList files={product.files} /> : <p className="vn-card p-8 text-center text-vn-muted">Ainda não há ficheiros aqui.</p>}
      </div>
    )
  }

  const lessons = product.modules.flatMap((m) => m.lessons)
  const progress = role === 'aluno' ? await prisma.lessonProgress.findMany({ where: { customerId: viewer.customerId!, lessonId: { in: lessons.map((l) => l.id) } } }) : []
  const done = new Set(progress.filter((p) => p.done).map((p) => p.lessonId))
  const current = lessons.find((l) => l.id === aula) ?? lessons.find((l) => !done.has(l.id)) ?? lessons[0]
  const lesson = current ? await loadLesson(current.id) : null
  if (!current || !lesson) return <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">{back}{review}<h1 className="vn-title">{product.name}</h1><p className="vn-card p-8 text-center text-vn-muted">Este curso ainda não tem aulas.</p></div>

  const index = lessons.findIndex((l) => l.id === current.id)
  const href = (id: string) => `/membros/${product.slug}?aula=${id}`
  const next = lessons[index + 1]
  const previous = lessons[index - 1]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-5">
      {back}{review}
      <ClassroomProgress seen={[...done]}>
        <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] gap-6 lg:gap-8 items-start">
          <div className="min-w-0 space-y-6">
            <header>
              <p className="text-sm text-vn-muted">{product.name}</p>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-vn-text break-words mt-0.5">{lesson.title}</h1>
            </header>
            <LessonView lesson={lesson} track={role === 'aluno'} start={progress.find((p) => p.lessonId === current.id)?.seconds ?? 0} />
            <div className="flex flex-wrap items-start justify-between gap-3 pt-5 border-t border-vn-border">
              {role === 'aluno' && <DoneButton key={current.id} lessonId={current.id} nextHref={next ? href(next.id) : null} />}
              <div className="flex flex-wrap gap-2">
                {previous && <Link href={href(previous.id)} className="vn-btn-soft"><ArrowLeft className="w-4 h-4" aria-hidden />Anterior</Link>}
                {next && <Link href={href(next.id)} className="vn-btn-soft">Seguinte<ArrowRight className="w-4 h-4" aria-hidden /></Link>}
              </div>
            </div>
            {role === 'aluno' && product.digital?.certificate && (
              <WhenFinished lessonIds={lessons.map((l) => l.id)}>
                <section className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-6 flex flex-wrap items-center justify-between gap-4">
                  <div><h2 className="font-bold text-vn-text">Terminou o curso. Parabéns!</h2><p className="text-vn-muted text-sm mt-0.5">O certificado sai com o nome que está no seu perfil.</p></div>
                  <CertificateButton productId={product.id} />
                </section>
              </WhenFinished>
            )}
          </div>
  
          <LessonList
            slug={product.slug}
            currentId={current.id}
            track={role === 'aluno'}
            modules={product.modules.map((m) => ({ id: m.id, title: m.title, lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, kind: l.kind, duration: l.duration })) }))}
          />
        </div>
      </ClassroomProgress>
    </div>
  )
}
