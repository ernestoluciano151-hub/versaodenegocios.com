export const dynamic = 'force-dynamic'
import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight, Banknote, Headphones, House, Landmark, Laptop, MessageCircle, Package, Smartphone, Truck, type LucideIcon } from 'lucide-react'
import type { Product } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { HeroBanner } from '@/components/store/HeroBanner'
import { CustomOrderPromo } from '@/components/store/CustomOrderPromo'
import { NewsletterForm } from '@/components/store/NewsletterForm'
import { ProductGrid } from '@/components/store/ProductGrid'

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  computadores: Laptop,
  smartphones: Smartphone,
  acessorios: Headphones,
  'smart-home': House,
}

const BENEFITS = [
  { icon: Truck, text: 'Entrega ao domicílio em Luanda' },
  { icon: Banknote, text: 'Pagamento na entrega' },
  { icon: Landmark, text: 'Transferência bancária' },
  { icon: MessageCircle, text: 'Apoio por WhatsApp' },
]

function SectionHeader({ title, href, link = 'Ver mais' }: { title: string; href: string; link?: string }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-5">
      <h2 className="vn-title">{title}</h2>
      <Link href={href} className="flex items-center gap-1 text-sm font-semibold text-vn-accent hover:underline whitespace-nowrap">
        {link} <ArrowRight className="w-4 h-4" aria-hidden />
      </Link>
    </div>
  )
}

/** Escolhe os produtos de cada secção: disponíveis primeiro e sem repetir nenhum. */
async function getSections() {
  const all = await prisma.product
    .findMany({ where: { kind: 'physical', active: true, visibility: 'visible', deletedAt: null }, orderBy: { updatedAt: 'desc' }, take: 100 })
    .catch(() => [])
  const pool = [...all].sort((a, b) => Number(b.stock > 0) - Number(a.stock > 0))
  const used = new Set<string>()
  const pick = (matches: (p: Product) => boolean, count: number, from = pool) => {
    const chosen = from.filter((p) => !used.has(p.id) && matches(p)).slice(0, count)
    chosen.forEach((p) => used.add(p.id))
    return chosen
  }
  const hero = pick((p) => p.featured && p.stock > 0 && p.images.length > 0, 1)[0] ?? null
  return {
    hero,
    featured: pick((p) => p.featured, 4),
    sale: pick((p) => p.salePrice !== null, 4),
    fresh: pick((p) => p.isNew && p.stock > 0, 4, [...pool].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())),
  }
}

/** Secção de produtos. Se não houver nenhum, não aparece nem o título. */
function ProductSection({ title, href, products }: { title: string; href: string; products: Product[] }) {
  if (products.length === 0) return null
  return (
    <section>
      <SectionHeader title={title} href={href} />
      <ProductGrid products={products} />
    </section>
  )
}

async function Categories() {
  const categories = await prisma.category
    .findMany({ where: { active: true, isVisible: true, deletedAt: null, parentId: null }, orderBy: { displayOrder: 'asc' }, take: 8 })
    .catch(() => [])
  if (categories.length === 0) return null
  return (
    <section>
      <SectionHeader title="Categorias" href="/produtos" link="Ver tudo" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {categories.map((cat) => {
          const Icon = CATEGORY_ICONS[cat.slug] ?? Package
          return (
            <Link
              key={cat.id}
              href={`/categoria/${cat.slug}`}
              className="vn-glass rounded-3xl p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 text-vn-text hover:text-vn-accent"
            >
              <span className="relative w-12 h-12 flex-shrink-0 rounded-2xl bg-orange-500/15 text-vn-accent flex items-center justify-center overflow-hidden">
                {cat.image ? <Image src={cat.image} alt="" fill sizes="48px" className="object-cover" /> : <Icon className="w-6 h-6" aria-hidden />}
              </span>
              <span className="font-bold">{cat.name}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

export default async function HomePage() {
  const { hero, featured, sale, fresh } = await getSections()

  return (
    <>
      <HeroBanner product={hero} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 space-y-14 md:space-y-20">
        <Categories />
        <ProductSection title="Produtos em destaque" href="/produtos?destaque=true" products={featured} />
        <ProductSection title="Em promoção" href="/produtos?promocao=true" products={sale} />
        <CustomOrderPromo />
        <ProductSection title="Acabados de chegar" href="/produtos?novo=true" products={fresh} />

        <ul className="vn-glass rounded-3xl px-5 py-6 sm:px-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {BENEFITS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-sm font-semibold text-vn-text">
              <Icon className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
              {text}
            </li>
          ))}
        </ul>

        <section className="rounded-3xl bg-vn-ink text-white border border-white/10 px-6 py-10 sm:p-12 text-center">
          <h2 className="text-2xl font-extrabold tracking-tight mb-2">Saiba primeiro</h2>
          <p className="text-gray-300 mb-6">Avisamos por email quando chegam produtos novos ou há promoções.</p>
          <NewsletterForm />
        </section>
      </div>
    </>
  )
}
