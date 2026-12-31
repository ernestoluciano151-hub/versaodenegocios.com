export const dynamic = 'force-dynamic'
import { notFound, permanentRedirect } from 'next/navigation'
import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { isDigital, productHref } from '@/lib/courses/rules'
import { isPartner } from '@/lib/stores/partner'
import { formatCurrency, calculateDiscount } from '@/lib/utils'
import { ProductGrid } from '@/components/store/ProductGrid'
import { AddToCartSection } from './AddToCartSection'
import { ProductGallery } from './ProductGallery'
import { Banknote, ChevronRight, Globe, ShieldCheck, Store, Truck } from 'lucide-react'
import { ProductReviews } from './ProductReviews'
import { ProductViewTracker } from '@/components/store/ProductViewTracker'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const product = await prisma.product.findUnique({ where: { slug } })
  if (!product || !product.active || product.visibility !== 'visible' || product.deletedAt) return { title: 'Produto não encontrado' }
  return {
    title: product.name,
    description: product.description.slice(0, 160),
    openGraph: { images: product.images[0] ? [product.images[0]] : [] },
  }
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { slug } = await params
  const product = await prisma.product.findUnique({
    where: { slug, active: true, visibility: 'visible', deletedAt: null },
    include: { category: true, store: { select: { id: true, name: true, slug: true } } },
  })

  if (!product) notFound()
  if (isDigital(product.kind)) {
    const query = new URLSearchParams(Object.entries(await searchParams).flatMap(([key, value]) => (typeof value === 'string' ? [[key, value]] : []))).toString()
    permanentRedirect(`${productHref(product.kind, slug)}${query && `?${query}`}`)
  }

  const related = await prisma.product.findMany({
    where: { active: true, visibility: 'visible', deletedAt: null, categoryId: product.categoryId, id: { not: product.id } },
    orderBy: [{ stock: 'desc' }, { updatedAt: 'desc' }],
    take: 4,
  })

  const discount = product.salePrice ? calculateDiscount(Number(product.price), Number(product.salePrice)) : 0
  // Ficha técnica: o que foi escrito no admin, mais os campos próprios do produto
  const specs = Object.entries({
    Marca: product.brand,
    Modelo: product.model,
    Estado: product.condition,
    Cor: product.color,
    Capacidade: product.capacity,
    ...((product.technicalSpecs as Record<string, string> | null) ?? {}),
    Referência: product.sku,
  }).filter(([, value]) => value && String(value).trim())

  const partner = isPartner(product.storeId) ? product.store : null

  const facts = [
    { icon: Truck, text: 'Entrega ao domicílio em Luanda' },
    { icon: Banknote, text: 'Pague na entrega ou por transferência' },
    product.warranty && { icon: ShieldCheck, text: `Garantia: ${product.warranty.trim()}${/^\d+$/.test(product.warranty.trim()) ? ' dias' : ''}` },
    product.originCountry && { icon: Globe, text: `Origem: ${product.originCountry}` },
  ].filter(Boolean) as { icon: typeof Truck; text: string }[]

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description ?? undefined,
    image: product.images,
    sku: product.sku,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    offers: {
      '@type': 'Offer',
      url: `${siteUrl}/produtos/${product.slug}`,
      priceCurrency: 'AOA',
      price: String(Number(product.salePrice ?? product.price)),
      availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@type': 'Organization', name: partner?.name ?? 'VN Commerce' },
    },
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ProductViewTracker
        contentId={product.slug}
        name={product.name}
        category={product.category?.name ?? null}
        value={Number(product.salePrice ?? product.price)}
      />

      <nav className="flex items-center gap-1.5 text-sm text-vn-muted mb-5 whitespace-nowrap" aria-label="Está em">
        <Link href="/" className="hover:text-vn-accent">Início</Link>
        <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" aria-hidden />
        {product.category && (
          <>
            <Link href={`/categoria/${product.category.slug}`} className="hover:text-vn-accent">{product.category.name}</Link>
            <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" aria-hidden />
          </>
        )}
        <span className="font-semibold text-vn-text truncate">{product.name}</span>
      </nav>

      <div className="lg:grid lg:grid-cols-2 lg:gap-12 lg:items-start">
        <div className="mb-7 lg:mb-0 lg:sticky lg:top-24">
          <ProductGallery images={product.images} name={product.name} />
        </div>

        <div>
          <p className="text-sm font-semibold text-vn-muted">{product.brand}</p>
          <h1 className="mt-1 text-2xl md:text-4xl font-extrabold tracking-tight leading-tight text-vn-text text-balance">{product.name}</h1>

          <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <p className="text-3xl md:text-4xl font-bold text-vn-text">{formatCurrency(Number(product.salePrice ?? product.price))}</p>
            {discount > 0 && (
              <p className="flex items-center gap-2 text-lg text-vn-muted">
                <span className="line-through">{formatCurrency(Number(product.price))}</span>
                <span className="rounded-full bg-orange-500 text-vn-ink text-sm font-bold px-3 py-0.5">-{discount}%</span>
              </p>
            )}
          </div>

          <p className={`mt-3 mb-6 text-sm font-semibold ${product.stock > 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
            {product.stock <= 0 ? 'Esgotado' : product.stock === 1 ? 'Em stock, resta 1' : product.stock <= 3 ? `Em stock, restam ${product.stock}` : 'Em stock'}
          </p>

          <AddToCartSection product={{
            id: product.id,
            name: product.name,
            slug: product.slug,
            brand: product.brand,
            price: Number(product.price),
            salePrice: product.salePrice ? Number(product.salePrice) : undefined,
            images: product.images,
            stock: product.stock,
            partner: !!partner,
          }} />

          {partner && (
            <p className="mt-4 flex items-center gap-2 text-sm text-vn-muted">
              <Store className="w-4 h-4 flex-shrink-0 text-vn-accent" aria-hidden />
              <span>Vendido por <Link href={`/lojas/${partner.slug}`} className="font-semibold text-vn-accent hover:underline">{partner.name}</Link>. A entrega e o pagamento são com a VN Commerce.</span>
            </p>
          )}

          <ul className="mt-6 pt-6 border-t border-vn-border grid sm:grid-cols-2 gap-x-6 gap-y-3.5">
            {facts.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-vn-text">
                <Icon className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="mt-14 grid lg:grid-cols-2 gap-10 lg:gap-12">
        <section>
          <h2 className="vn-title mb-4">Descrição</h2>
          <p className="text-vn-text leading-relaxed whitespace-pre-wrap break-words max-w-prose">{product.description}</p>
        </section>

        <section>
          <h2 className="vn-title mb-4">Ficha técnica</h2>
          <dl className="vn-card px-5 py-1 divide-y divide-vn-border">
            {specs.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-6 py-3 text-sm">
                <dt className="text-vn-muted first-letter:uppercase">{key}</dt>
                <dd className="font-semibold text-vn-text text-right break-words min-w-0">{String(value)}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <ProductReviews slug={slug} />

      {related.length > 0 && (
        <section className="mt-14">
          <h2 className="vn-title mb-5">Também lhe pode interessar</h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  )
}
