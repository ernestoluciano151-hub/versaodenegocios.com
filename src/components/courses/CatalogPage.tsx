import Link from 'next/link'
import { BookOpen, FileText } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'
import { StoreSearch } from '@/components/store/StoreSearch'
import { loadCatalog, readFilters, type CatalogFilters } from '@/lib/courses/catalog'
import { LEVELS, SECTION, type DigitalKind } from '@/lib/courses/rules'
import { CourseGrid } from './CourseCard'

const TEXT = {
  course: { icon: BookOpen, intro: 'Aprenda ao seu ritmo, no telemóvel ou no computador. Depois de pagar, o curso fica na sua área de membros.', search: 'Procurar um curso', none: 'Não encontrámos nenhum curso assim.' },
  download: { icon: FileText, intro: 'Livros digitais, modelos e guias para descarregar. Depois de pagar, ficam na sua área de membros.', search: 'Procurar um infoproduto', none: 'Não encontrámos nenhum infoproduto assim.' },
} as const

const chip = (active: boolean) =>
  `px-4 py-2 rounded-full border text-sm font-semibold whitespace-nowrap ${active ? 'bg-orange-500 border-orange-500 text-vn-ink' : 'bg-vn-solid border-vn-border text-vn-text hover:border-orange-500'}`

function Chips({ label, options, value, href }: { label: string; options: { value: string; label: string }[]; value: string; href: (value: string) => string }) {
  return (
    <nav aria-label={label} className="flex gap-2 overflow-x-auto -mx-4 px-4 py-1 sm:mx-0 sm:px-0 sm:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => <Link key={o.value} href={href(o.value)} aria-current={o.value === value ? 'true' : undefined} className={chip(o.value === value)}>{o.label}</Link>)}
    </nav>
  )
}

/** Catálogo de cursos ou de infoprodutos. Os filtros vivem no endereço. */
export async function CatalogPage({ kind, searchParams }: { kind: DigitalKind; searchParams: Record<string, string | string[] | undefined> }) {
  const f = readFilters(searchParams)
  const { items, topics } = await loadCatalog(kind, f)
  const { path, title } = SECTION[kind]
  const text = TEXT[kind]
  if (topics.length === 0) return <><EmptySection title={title} icon={text.icon} /><div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10"><TeachWithUs /></div></>

  const href = (changes: Partial<CatalogFilters>) => {
    const next = { ...f, ...changes }
    const q = new URLSearchParams(Object.entries({ q: next.q, tema: next.topic, nivel: next.level, ordem: next.order }).filter(([, value]) => value))
    return q.size > 0 ? `${path}?${q}` : path
  }
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-6 sm:space-y-8">
      <header className="vn-glass rounded-3xl p-6 sm:p-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-vn-text">{title}</h1>
        <p className="text-vn-muted mt-2 mb-6 max-w-prose">{text.intro}</p>
        <StoreSearch label={text.search} defaultValue={f.q} hidden={{ tema: f.topic, nivel: f.level, ordem: f.order }} />
      </header>

      <div className="space-y-3">
        {topics.length > 1 && <Chips label="Tema" value={f.topic} href={(topic) => href({ topic })} options={[{ value: '', label: 'Todos os temas' }, ...topics.map((t) => ({ value: t, label: t }))]} />}
        {kind === 'course' && <Chips label="Nível" value={f.level} href={(level) => href({ level })} options={[{ value: '', label: 'Todos os níveis' }, ...LEVELS.map((l) => ({ value: l, label: l }))]} />}
        <Chips label="Ordem" value={f.order} href={(order) => href({ order })} options={[{ value: '', label: 'Mais recentes' }, { value: 'preco', label: 'Preço mais baixo' }, { value: 'preco-desc', label: 'Preço mais alto' }]} />
      </div>

      {items.length > 0 ? <CourseGrid items={items} /> : (
        <div className="vn-card px-6 py-14 text-center">
          <p className="text-lg font-bold text-vn-text mb-5">{text.none}</p>
          <Link href={path} className="vn-btn-soft">Ver tudo</Link>
        </div>
      )}
      <TeachWithUs />
    </div>
  )
}

function TeachWithUs() {
  return (
    <section className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-6 sm:p-9 flex flex-wrap items-center justify-between gap-5">
      <div className="max-w-xl">
        <h2 className="vn-title">Sabe ensinar alguma coisa?</h2>
        <p className="text-vn-muted mt-1">Venda aqui os seus cursos, livros digitais e modelos. Nós tratamos do pagamento e do acesso.</p>
      </div>
      <Link href="/produtor" className="vn-btn">Vender na VN Commerce</Link>
    </section>
  )
}
