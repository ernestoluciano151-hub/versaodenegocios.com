import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Award, Check, ChevronDown, ChevronRight, CirclePlay, Clock, FileText, Landmark, Lock, Smartphone, Store } from 'lucide-react'
import { ProductViewTracker } from '@/components/store/ProductViewTracker'
import { ProductReviews } from '@/app/(store)/produtos/[slug]/ProductReviews'
import { getViewer, roleFor } from '@/lib/courses/access'
import { findDigital, loadDigital, type DigitalPageData } from '@/lib/courses/catalog'
import { loadLesson } from '@/lib/courses/classroom'
import { accessLabel, count, durationLabel, SECTION, sizeLabel, type DigitalKind } from '@/lib/courses/rules'
import { calculateDiscount, formatCurrency } from '@/lib/utils'
import { BuyBox } from './BuyBox'
import { Cover, CourseGrid } from './CourseCard'
import { LessonView } from './LessonView'

export async function digitalMetadata(kind: DigitalKind, slug: string): Promise<Metadata> {
  const item = await loadDigital(kind, slug)
  if (!item) return { title: `${SECTION[kind].item} não encontrado` }
  return { title: item.name, description: item.description.slice(0, 160), openGraph: { images: item.image ? [item.image] : [] } }
}

function Program({ item, playing }: { item: DigitalPageData; playing: string }) {
  return (
    <section aria-labelledby="program-title">
      <h2 id="program-title" className="vn-title mb-1">Programa</h2>
      <p className="text-vn-muted mb-4">{[count(item.modules.length, 'módulo', 'módulos'), count(item.lessons, 'aula', 'aulas'), durationLabel(item.seconds)].filter(Boolean).join(', ')}</p>
      <div className="vn-card divide-y divide-vn-border overflow-hidden">
        {item.modules.map((m, i) => (
          <details key={m.id} open={i === 0 || m.lessons.some((l) => l.id === playing)} className="group">
            <summary className="flex items-center gap-3 px-5 py-4 cursor-pointer list-none [&::-webkit-details-marker]:hidden hover:bg-vn-hover">
              <span className="min-w-0 flex-1"><span className="block font-semibold text-vn-text break-words">{i + 1}. {m.title}</span><span className="text-sm text-vn-muted">{count(m.lessons.length, 'aula', 'aulas')}</span></span>
              <ChevronDown className="w-5 h-5 text-vn-muted transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <ul className="border-t border-vn-border">
              {m.lessons.map((l) => {
                const Icon = l.preview ? CirclePlay : l.kind === 'video' ? Lock : FileText
                return (
                  <li key={l.id} className="px-5 py-3 flex items-center gap-3 text-sm">
                    <Icon className={`w-4 h-4 flex-shrink-0 ${l.preview ? 'text-vn-accent' : 'text-vn-muted'}`} aria-hidden />
                    <span className="min-w-0 flex-1 text-vn-text break-words">{l.title}</span>
                    {l.preview && <Link href={`${SECTION.course.path}/${item.slug}?aula=${l.id}#aula`} aria-current={l.id === playing ? 'true' : undefined} className="font-semibold text-vn-accent hover:underline whitespace-nowrap">Ver grátis</Link>}
                    {l.duration > 0 && <span className="text-vn-muted whitespace-nowrap">{durationLabel(l.duration)}</span>}
                  </li>
                )
              })}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}

/** Página de venda de um curso ou infoproduto. `aula` abre uma aula grátis. */
export async function DigitalPage({ kind, slug, aula }: { kind: DigitalKind; slug: string; aula: string }) {
  const item = await loadDigital(kind, slug)
  if (!item) notFound()
  const { path, title } = SECTION[kind]
  const course = kind === 'course'
  const free = item.modules.flatMap((m) => m.lessons).find((l) => l.id === aula && l.preview)
  const [viewer, lesson, related] = await Promise.all([
    getViewer(), free ? loadLesson(free.id) : null, findDigital({ kind, slug: { not: slug }, digital: { topic: item.topic } }, 3),
  ])
  const mine = await roleFor(viewer, item.id) === 'aluno'

  const price = item.salePrice ?? item.price
  const discount = item.salePrice !== null ? calculateDiscount(item.price, item.salePrice) : 0
  const facts = [
    { icon: Clock, text: item.accessDays === null ? 'Acesso para sempre' : `Acesso durante ${accessLabel(item.accessDays)}` },
    course ? { icon: CirclePlay, text: [count(item.lessons, 'aula', 'aulas'), durationLabel(item.seconds)].filter(Boolean).join(', ') } : { icon: FileText, text: `${count(item.files, 'ficheiro', 'ficheiros')} para descarregar` },
    { icon: Smartphone, text: 'No telemóvel, tablet ou computador' },
    ...(item.certificate ? [{ icon: Award, text: 'Certificado de participação' }] : []),
    { icon: Landmark, text: 'Abre quando confirmarmos o pagamento' },
  ]
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'
  const seller = { '@type': 'Organization', name: item.partner?.name ?? 'VN Commerce' }
  const jsonLd = {
    '@context': 'https://schema.org', '@type': course ? 'Course' : 'Product', name: item.name, description: item.description, image: item.image ?? undefined,
    ...(course ? { provider: seller } : {}),
    offers: { '@type': 'Offer', url: `${siteUrl}${path}/${item.slug}`, priceCurrency: 'AOA', price: String(price), availability: 'https://schema.org/InStock', category: 'Paid', seller },
  }

  // No computador fica ao lado; no telemóvel vem logo a seguir à capa
  const buy = (
    <div className="lg:col-start-2 lg:row-start-1 lg:row-span-2">
      <aside className="vn-card p-5 sm:p-6 lg:sticky lg:top-24" aria-label="Comprar">
        {mine ? (
          <><p className="font-semibold text-vn-text mb-4">Já tem este {SECTION[kind].one}.</p><Link href={`/membros/${item.slug}`} className="vn-btn w-full">{course ? 'Continuar o curso' : 'Abrir'}</Link></>
        ) : (
          <>
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-5">
              <strong className="text-3xl font-bold text-vn-text">{formatCurrency(price)}</strong>
              {discount > 0 && <span className="flex items-center gap-2 text-vn-muted"><span className="line-through">{formatCurrency(item.price)}</span><span className="rounded-full bg-orange-500 text-vn-ink text-sm font-bold px-3 py-0.5">-{discount}%</span></span>}
            </p>
            <BuyBox item={{ id: item.id, name: item.name, slug: item.slug, author: item.author, kind, image: item.image, price: item.price, salePrice: item.salePrice, partner: !!item.partner }} />
          </>
        )}
        <ul className="space-y-3 md:mt-6 md:pt-6 md:border-t border-vn-border">
          {facts.map(({ icon: Icon, text }) => <li key={text} className="flex items-center gap-3 text-sm text-vn-text"><Icon className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />{text}</li>)}
        </ul>
        {item.partner && <p className="mt-5 pt-5 border-t border-vn-border flex items-start gap-3 text-sm text-vn-muted"><Store className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden /><span>Vendido por <Link href={`/lojas/${item.partner.slug}`} className="font-semibold text-vn-accent hover:underline">{item.partner.name}</Link>. O pagamento é com a VN Commerce.</span></p>}
      </aside>
    </div>
  )

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductViewTracker contentId={item.slug} name={item.name} category={title} value={price} />
      <nav className="flex items-center gap-1.5 text-sm text-vn-muted mb-5" aria-label="Está em">
        <Link href={path} className="hover:text-vn-accent">{title}</Link>
        <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" aria-hidden />
        <span className="font-semibold text-vn-text truncate">{item.name}</span>
      </nav>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] gap-x-12 gap-y-8 lg:gap-y-10">
        <div className="space-y-6 lg:space-y-8 min-w-0">
          <header>
            <p className="flex flex-wrap gap-2 text-sm font-semibold mb-3">
              <span className="rounded-full bg-orange-500/15 text-vn-accent px-3 py-1">{item.topic}</span>
              {item.level && <span className="rounded-full bg-vn-hover text-vn-text px-3 py-1">{item.level}</span>}
            </p>
            <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight leading-tight text-vn-text text-balance break-words">{item.name}</h1>
            <p className="mt-3 text-vn-muted">{course ? 'Com' : 'De'} <strong className="text-vn-text">{item.author}</strong></p>
          </header>

          <section id="aula" className="scroll-mt-24" aria-label={lesson ? `Aula grátis: ${lesson.title}` : undefined}>
            {lesson ? <><p className="font-semibold text-vn-text mb-3">Aula grátis: {lesson.title}</p><LessonView lesson={lesson} /></> : <Cover image={item.image} course={course} sizes="(max-width: 1024px) 100vw, 800px" className="rounded-3xl" first />}
          </section>
        </div>

        {buy}

        <div className="space-y-10 min-w-0">
          {item.outcomes.length > 0 && (
            <section className="vn-card p-5 sm:p-7">
              <h2 className="vn-title mb-4">{course ? 'O que vai aprender' : 'O que recebe'}</h2>
              <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-3">
                {item.outcomes.map((o) => <li key={o} className="flex gap-3 text-vn-text"><Check className="w-5 h-5 flex-shrink-0 text-vn-accent mt-0.5" aria-hidden /><span className="min-w-0 break-words">{o}</span></li>)}
              </ul>
            </section>
          )}
          {course && <Program item={item} playing={lesson?.id ?? ''} />}
          <section>
            <h2 className="vn-title mb-4">Descrição</h2>
            <p className="text-vn-text leading-relaxed whitespace-pre-wrap break-words max-w-prose">{item.description}</p>
          </section>
          {!course && (
            <section>
              <h2 className="vn-title mb-4">Ficheiros</h2>
              <ul className="vn-card px-5 divide-y divide-vn-border">
                {item.fileList.map((f) => <li key={f.name} className="py-3 flex items-center gap-3 text-sm"><FileText className="w-5 h-5 text-vn-accent flex-shrink-0" aria-hidden /><span className="min-w-0 flex-1 text-vn-text break-words">{f.name}</span><span className="text-vn-muted whitespace-nowrap">{sizeLabel(f.size)}</span></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>

      <ProductReviews slug={slug} />
      {related.length > 0 && <section className="mt-14"><h2 className="vn-title mb-5">Também lhe pode interessar</h2><CourseGrid items={related} /></section>}
    </div>
  )
}
