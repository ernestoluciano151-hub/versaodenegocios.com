import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Package, Store } from 'lucide-react'
import { EmptySection } from '@/components/store/EmptySection'
import { StoreSearch } from '@/components/store/StoreSearch'
import { ON_SALE } from '@/lib/affiliate/stores'
import { prisma } from '@/lib/prisma'
import { OPEN_PARTNER } from '@/lib/stores'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  // Fora do Google enquanto não houver nenhuma loja com produtos
  const open = await prisma.store.count({ where: OPEN_PARTNER })
  return { title: 'Lojas parceiras', description: 'Lojas que vendem na VN Commerce, com entrega e pagamento feitos por nós.', robots: open > 0 ? undefined : { index: false, follow: true } }
}

function OpenStore() {
  return (
    <section className="rounded-3xl border border-orange-500/40 bg-orange-500/10 p-6 sm:p-9 flex flex-wrap items-center justify-between gap-5">
      <div className="max-w-xl">
        <h2 className="vn-title">Tem produtos para vender?</h2>
        <p className="text-vn-muted mt-1">Abra a sua loja aqui. Nós recebemos o pagamento e entregamos ao cliente.</p>
      </div>
      <Link href="/conta/loja" className="vn-btn"><Store className="w-5 h-5" aria-hidden />Abrir a minha loja</Link>
    </section>
  )
}

export default async function LojasPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const { q } = await searchParams
  const query = typeof q === 'string' ? q.trim().slice(0, 80) : ''
  const stores = await prisma.store.findMany({
    where: {
      ...OPEN_PARTNER,
      ...(query ? { OR: [{ name: { contains: query, mode: 'insensitive' } }, { description: { contains: query, mode: 'insensitive' } }] } : {}),
    },
    select: { slug: true, name: true, description: true, logo: true, _count: { select: { products: { where: ON_SALE } } } },
    orderBy: { name: 'asc' },
  })

  if (stores.length === 0 && !query) {
    return (
      <>
        <EmptySection title="Lojas parceiras" icon={Store} />
        <div className="max-w-4xl mx-auto px-4 pb-16"><OpenStore /></div>
      </>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-6 sm:space-y-8">
      <header className="vn-glass rounded-3xl p-6 sm:p-10">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-vn-text">Lojas parceiras</h1>
        <p className="text-vn-muted mt-2 mb-6 max-w-prose">Compre a quem vende connosco. A entrega e o pagamento são com a VN Commerce.</p>
        <StoreSearch label="Procurar uma loja" defaultValue={query} />
      </header>

      {stores.length === 0 ? (
        <div className="vn-card px-6 py-14 text-center">
          <p className="text-lg font-bold text-vn-text mb-5">Não encontrámos nenhuma loja com &quot;{query}&quot;</p>
          <Link href="/lojas" className="vn-btn-soft">Ver todas as lojas</Link>
        </div>
      ) : (
        <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {stores.map((s) => (
            <li key={s.slug} className="vn-card p-5 sm:p-6 flex flex-col">
              <div className="flex items-start gap-4 sm:block">
                <span className="relative w-14 h-14 rounded-2xl bg-orange-500/15 overflow-hidden flex items-center justify-center flex-shrink-0">
                  {s.logo ? <Image src={s.logo} alt="" fill sizes="56px" className="object-cover" /> : <Store className="w-7 h-7 text-vn-accent" aria-hidden />}
                </span>
                <div className="min-w-0 sm:mt-4">
                  <h2 className="text-lg font-bold text-vn-text break-words">{s.name}</h2>
                  <p className="text-sm text-vn-muted line-clamp-2 mt-0.5">{s.description}</p>
                </div>
              </div>
              <p className="inline-flex self-start items-center gap-1.5 mt-4 mb-5 px-3 py-1 rounded-full bg-vn-hover text-sm font-medium text-vn-text">
                <Package className="w-4 h-4 text-vn-accent" aria-hidden />{s._count.products === 1 ? '1 produto' : `${s._count.products} produtos`}
              </p>
              <Link href={`/lojas/${s.slug}`} aria-label={`Visitar a loja ${s.name}`} className="vn-btn w-full mt-auto">Visitar loja <ArrowRight className="w-4 h-4" aria-hidden /></Link>
            </li>
          ))}
        </ul>
      )}
      <OpenStore />
    </div>
  )
}
