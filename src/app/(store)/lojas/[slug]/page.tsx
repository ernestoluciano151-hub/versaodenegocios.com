import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { ChevronRight, CirclePlay, CreditCard, Package, Store, Truck } from 'lucide-react'
import { CourseGrid } from '@/components/courses/CourseCard'
import { Pagination } from '@/components/store/Pagination'
import { ProductGrid } from '@/components/store/ProductGrid'
import { StoreSearch } from '@/components/store/StoreSearch'
import { ON_SALE } from '@/lib/affiliate/stores'
import { findDigital } from '@/lib/courses/catalog'
import { count } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'
import { PARTNER_STORE } from '@/lib/stores'

export const dynamic = 'force-dynamic'

const PER_PAGE = 20

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const getStore = cache((slug: string) => prisma.store.findFirst({
  where: { ...PARTNER_STORE, slug, active: true },
  select: { id: true, slug: true, name: true, description: true, logo: true, _count: { select: { products: { where: ON_SALE } } } },
}))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const store = await getStore((await params).slug)
  if (!store) return { title: 'Loja não encontrada' }
  return { title: store.name, description: store.description ?? undefined, robots: store._count.products > 0 ? undefined : { index: false, follow: true } }
}

export default async function LojaPage({ params, searchParams }: Props) {
  const store = await getStore((await params).slug)
  if (!store) notFound()

  const sp = await searchParams
  const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, 80) : '')
  const query = text(sp.q)
  const category = text(sp.categoria)
  const page = Math.min(1000, Math.max(1, Math.floor(Number(sp.pagina)) || 1))

  const onSale = { storeId: store.id, kind: 'physical' as const, ...ON_SALE }
  const where = {
    ...onSale,
    ...(category ? { category: { slug: category } } : {}),
    ...(query ? { OR: [{ name: { contains: query, mode: 'insensitive' as const } }, { brand: { contains: query, mode: 'insensitive' as const } }] } : {}),
  }
  const [categories, found, products, digital] = await Promise.all([
    prisma.category.findMany({ where: { products: { some: onSale } }, select: { slug: true, name: true }, orderBy: { name: 'asc' } }),
    prisma.product.count({ where }),
    prisma.product.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    findDigital({ storeId: store.id }),
  ])

  const href = (changes: Record<string, string>) => {
    const q = new URLSearchParams(Object.entries({ q: query, categoria: category, ...changes }).filter(([, value]) => value))
    return `/lojas/${store.slug}${q.size > 0 ? `?${q}` : ''}`
  }
  const total = store._count.products
  const goods = total - digital.length
  const facts = [
    goods > 0 || digital.length === 0 ? { icon: Package, title: goods === 1 ? '1 produto' : `${goods} produtos`, text: 'à venda nesta loja' } : { icon: Package, title: count(digital.length, 'curso ou infoproduto', 'cursos e infoprodutos'), text: 'à venda nesta loja' },
    goods > 0 || digital.length === 0 ? { icon: Truck, title: 'Entrega connosco', text: 'feita pela VN Commerce' } : { icon: CirclePlay, title: 'Na área de membros', text: 'abre quando o pagamento é confirmado' },
    { icon: CreditCard, title: 'Pagamento', text: digital.length === 0 ? 'na entrega ou por transferência' : goods > 0 ? 'produtos na entrega ou por transferência, cursos por transferência' : 'por transferência' },
  ]

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <nav className="flex items-center gap-1.5 text-sm text-vn-muted mb-5" aria-label="Está em">
        <Link href="/lojas" className="hover:text-vn-accent">Lojas parceiras</Link>
        <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" aria-hidden />
        <span className="font-semibold text-vn-text truncate">{store.name}</span>
      </nav>

      <header className="vn-glass rounded-3xl p-5 sm:p-8 mb-6 sm:mb-8">
        <div className="flex items-start gap-4 sm:gap-6">
          <span className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-orange-500/15 overflow-hidden flex items-center justify-center flex-shrink-0">
            {store.logo ? <Image src={store.logo} alt="" fill sizes="96px" className="object-cover" /> : <Store className="w-10 h-10 text-vn-accent" aria-hidden />}
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-vn-text break-words">{store.name}</h1>
            <p className="text-vn-muted mt-1 max-w-prose break-words">{store.description}</p>
          </div>
        </div>
        <ul className="grid sm:grid-cols-3 gap-3 mt-6 pt-6 border-t border-vn-border">
          {facts.map(({ icon: Icon, title, text }) => (
            <li key={title} className="vn-card p-3.5 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-orange-500/15 text-vn-accent flex items-center justify-center flex-shrink-0"><Icon className="w-5 h-5" aria-hidden /></span>
              <span className="text-sm text-vn-muted"><strong className="block text-vn-text">{title}</strong>{text}</span>
            </li>
          ))}
        </ul>
      </header>

      {goods > 0 && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-6">
          <StoreSearch label="Procurar nesta loja" defaultValue={query} hidden={{ categoria: category }} />
          {categories.length > 1 && (
            <nav aria-label="Categorias" className="flex gap-2 overflow-x-auto -mx-4 px-4 py-1 lg:mx-0 lg:px-0 lg:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {[{ slug: '', name: 'Todos' }, ...categories].map((c) => (
                <Link
                  key={c.slug} href={href({ categoria: c.slug })} aria-current={c.slug === category ? 'true' : undefined}
                  className={`px-4 py-2 rounded-full border text-sm font-semibold whitespace-nowrap ${c.slug === category ? 'bg-orange-500 border-orange-500 text-vn-ink' : 'bg-vn-solid border-vn-border text-vn-text hover:border-orange-500'}`}
                >
                  {c.name}
                </Link>
              ))}
            </nav>
          )}
        </div>
      )}

      {products.length > 0
        ? <ProductGrid products={products} />
        : (goods > 0 || digital.length === 0) && (
          <div className="vn-card px-6 py-14 text-center text-vn-muted">
            {total === 0
              ? <p>Ainda não foi publicado nenhum conteúdo ou produto. Volte mais tarde.</p>
              : <><p className="mb-5">Não encontrámos nenhum produto assim nesta loja.</p><Link href={`/lojas/${store.slug}`} className="vn-btn-soft">Ver todos</Link></>}
          </div>
        )}
      {digital.length > 0 && page === 1 && !query && !category && (
        <section className={goods > 0 ? 'mt-12' : ''}><h2 className="vn-title mb-5">Cursos e infoprodutos</h2><CourseGrid items={digital} /></section>
      )}
      <Pagination page={page} totalPages={Math.ceil(found / PER_PAGE)} href={(n) => href({ pagina: n > 1 ? String(n) : '' })} />
    </div>
  )
}
