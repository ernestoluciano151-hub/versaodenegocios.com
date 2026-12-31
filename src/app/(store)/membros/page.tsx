import type { Metadata } from 'next'
import Link from 'next/link'
import { Award, CirclePlay, Lock } from 'lucide-react'
import { Cover } from '@/components/courses/CourseCard'
import { FileList } from '@/components/courses/LessonView'
import { EmptySection } from '@/components/store/EmptySection'
import { findDigital } from '@/lib/courses/catalog'
import { loadLibrary, type LibraryItem } from '@/lib/courses/classroom'
import { count, productHref, SECTION } from '@/lib/courses/rules'
import { getCustomerSession } from '@/lib/customer-auth'

export const metadata: Metadata = { title: 'Área de membros', robots: { index: false, follow: true } }
export const dynamic = 'force-dynamic'

const day = (date: Date) => date.toLocaleDateString('pt-AO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Luanda' })
const until = (item: LibraryItem) => (!item.expiresAt ? '' : item.expired ? `O acesso acabou em ${day(item.expiresAt)}.` : `Pode ver até ${day(item.expiresAt)}.`)

function Bar({ item }: { item: LibraryItem }) {
  return (
    <div>
      <progress value={item.percent} max={100} className="vn-progress" aria-label={`Já viu ${item.percent}% de ${item.name}`} />
      <p className="text-sm text-vn-muted mt-1.5">{item.done === item.lessons && item.lessons > 0 ? 'Curso terminado' : `${item.done} de ${count(item.lessons, 'aula', 'aulas')}`}</p>
    </div>
  )
}

function Expired({ item }: { item: LibraryItem }) {
  return (
    <p className="text-sm text-vn-muted">
      {until(item)}{item.onSale && <> <Link href={productHref(item.kind, item.slug)} className="relative z-10 font-semibold text-vn-accent hover:underline">Comprar outra vez</Link></>}
    </p>
  )
}

export default async function MembrosPage() {
  const customer = await getCustomerSession()
  if (!customer) {
    // Sem nada publicado não vale a pena pedir para entrar
    if ((await findDigital({}, 1)).length === 0) return <EmptySection title="Área de membros" icon={CirclePlay} />
    return (
      <div className="max-w-xl mx-auto px-4 py-20 md:py-28 text-center">
        <div className="vn-glass rounded-3xl px-6 py-12 sm:px-10">
          <Lock className="w-10 h-10 mx-auto mb-5 text-vn-accent" aria-hidden />
          <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-3">Área de membros</h1>
          <p className="text-vn-muted mb-8">Entre na conta com que comprou para abrir os seus cursos e infoprodutos.</p>
          <Link href="/conta/login?callbackUrl=/membros" className="vn-btn">Entrar</Link>
        </div>
      </div>
    )
  }

  const library = await loadLibrary(customer.id)
  if (library.length === 0) {
    if ((await findDigital({}, 1)).length === 0) return <EmptySection title="Área de membros" icon={CirclePlay} />
    return (
      <div className="max-w-xl mx-auto px-4 py-20 md:py-28 text-center">
        <div className="vn-glass rounded-3xl px-6 py-12 sm:px-10">
          <CirclePlay className="w-10 h-10 mx-auto mb-5 text-vn-accent" aria-hidden />
          <h1 className="text-3xl font-extrabold tracking-tight text-vn-text mb-3">Ainda não tem nada aqui</h1>
          <p className="text-vn-muted mb-8">Os cursos e infoprodutos que comprar aparecem aqui assim que confirmarmos o pagamento.</p>
          <div className="flex flex-wrap justify-center gap-3"><Link href="/cursos" className="vn-btn">Ver cursos</Link><Link href="/infoprodutos" className="vn-btn-soft">Ver infoprodutos</Link></div>
        </div>
      </div>
    )
  }

  const courses = library.filter((i) => i.kind === 'course')
  const downloads = library.filter((i) => i.kind === 'download')
  const active = courses.filter((c) => !c.expired && c.next)
  // Primeiro o que se viu há menos tempo; se ainda não viu nada, o que comprou por último
  const hero = [...active].filter((c) => c.done < c.lessons).sort((a, b) => (b.lastSeen?.getTime() ?? 0) - (a.lastSeen?.getTime() ?? 0))[0] ?? null

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-10 sm:space-y-12">
      <h1 className="text-3xl font-extrabold tracking-tight text-vn-text">Área de membros</h1>

      {hero?.next && (
        <section className="relative overflow-hidden rounded-3xl bg-vn-ink text-white grid md:grid-cols-2" aria-label="Continuar">
          <Cover image={hero.image} course sizes="(max-width: 768px) 100vw, 640px" className="md:aspect-auto md:h-full md:min-h-72" />
          <div className="p-6 sm:p-9 flex flex-col justify-center">
            <p className="text-sm font-semibold text-orange-400">{hero.lastSeen ? 'Continuar a ver' : 'Comece por aqui'}</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 break-words">{hero.name}</h2>
            <p className="text-white/80 mt-2">A seguir: {hero.next.title}</p>
            <progress value={hero.percent} max={100} className="vn-progress mt-5" aria-label={`Já viu ${hero.percent}%`} />
            <p className="text-sm text-white/80 mt-1.5">{hero.done} de {count(hero.lessons, 'aula', 'aulas')}</p>
            <Link href={`/membros/${hero.slug}?aula=${hero.next.id}`} className="vn-btn self-start mt-6"><CirclePlay className="w-5 h-5" aria-hidden />{hero.lastSeen ? 'Continuar' : 'Começar'}</Link>
          </div>
        </section>
      )}

      {courses.length > 0 && (
        <section>
          <h2 className="vn-title mb-5">Os meus cursos</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {courses.map((c) => (
              <li key={c.productId} className={`vn-card relative overflow-hidden flex flex-col ${c.expired ? '' : 'transition-shadow hover:shadow-lg'}`}>
                <Cover image={c.image} course sizes="(max-width: 640px) 100vw, 400px" className={c.expired ? 'opacity-50' : ''} />
                <div className="p-4 sm:p-5 flex flex-1 flex-col">
                  <h3 className="font-bold text-vn-text break-words">{c.expired ? c.name : <Link href={`/membros/${c.slug}${c.next ? `?aula=${c.next.id}` : ''}`} className="after:absolute after:inset-0">{c.name}</Link>}</h3>
                  <p className="text-sm text-vn-muted mt-0.5 mb-4">{c.author}</p>
                  <div className="mt-auto space-y-2">
                    {c.expired ? <Expired item={c} /> : <><Bar item={c} />{c.expiresAt && <p className="text-sm text-vn-muted">{until(c)}</p>}</>}
                    {c.certificate && <Link href={`/certificado/${c.certificate}`} className="relative z-10 inline-flex items-center gap-1.5 text-sm font-semibold text-vn-accent hover:underline"><Award className="w-4 h-4" aria-hidden />Ver o certificado</Link>}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {downloads.length > 0 && (
        <section>
          <h2 className="vn-title mb-5">Os meus infoprodutos</h2>
          <ul className="space-y-6">
            {downloads.map((d) => (
              <li key={d.productId} className="grid sm:grid-cols-[12rem_minmax(0,1fr)] gap-4 sm:gap-6 items-start">
                <Cover image={d.image} course={false} sizes="(max-width: 640px) 100vw, 192px" className={`rounded-2xl ${d.expired ? 'opacity-50' : ''}`} />
                <div className="min-w-0">
                  <h3 className="font-bold text-vn-text break-words">{d.name}</h3>
                  <p className="text-sm text-vn-muted mb-3">{[d.author, d.expired ? '' : until(d)].filter(Boolean).join('. ')}</p>
                  {d.expired ? <Expired item={d} /> : <FileList files={d.files} />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-sm text-vn-muted">Procura mais? Veja os <Link href={SECTION.course.path} className="font-semibold text-vn-accent hover:underline">cursos</Link> e os <Link href={SECTION.download.path} className="font-semibold text-vn-accent hover:underline">infoprodutos</Link> que temos.</p>
    </div>
  )
}
