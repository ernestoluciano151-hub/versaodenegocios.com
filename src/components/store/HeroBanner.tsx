import Image from 'next/image'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import type { Product } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { formatCurrency } from '@/lib/utils'

/** Destaque da página inicial. Sem banner no admin, mostra o produto recebido. */
export async function HeroBanner({ product }: { product: Product | null }) {
  // Se houver um banner activo em Admin → Banners, é esse que aparece.
  const banner = await prisma.heroBanner
    .findFirst({ where: { active: true }, orderBy: { order: 'asc' } })
    .catch(() => null)

  if (banner) {
    return (
      <section className="px-3 sm:px-6 lg:px-8 pt-6">
        <div
          className="relative max-w-7xl mx-auto rounded-3xl overflow-hidden bg-cover bg-center"
          style={{ backgroundColor: banner.bgColor, backgroundImage: banner.imageUrl ? `url(${banner.imageUrl})` : undefined }}
        >
          {banner.imageUrl && <div className="absolute inset-0 bg-black/50" />}
          <div className="relative max-w-2xl px-6 sm:px-12 py-16 md:py-24" style={{ color: banner.textColor }}>
            <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-tight mb-5">{banner.title}</h1>
            {banner.subtitle && <p className="text-lg leading-relaxed opacity-85 mb-8">{banner.subtitle}</p>}
            <div className="flex flex-wrap gap-3">
              {banner.ctaLabel && banner.ctaUrl && (
                <Link href={banner.ctaUrl} className="vn-btn">
                  {banner.ctaLabel} <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
              )}
              {banner.ctaLabel2 && banner.ctaUrl2 && (
                <Link href={banner.ctaUrl2} className="vn-btn border border-white/40 bg-black/30 text-white hover:bg-black/50">
                  {banner.ctaLabel2}
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 md:pt-14">
      <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
        <div className="lg:col-span-7">
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-vn-text text-balance">
            Tecnologia importada, entregue em Luanda.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-vn-muted max-w-xl">
            Computadores, telemóveis e acessórios que trazemos da China, dos EUA, de Portugal e do Brasil.
            Encomende aqui e, se preferir, pague só quando receber.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/produtos" className="vn-btn">
              Ver produtos <ArrowRight className="w-4 h-4" aria-hidden />
            </Link>
            <Link href="/produtos?promocao=true" className="vn-btn-soft">
              Ver promoções
            </Link>
          </div>
        </div>

        {product && (
          <Link href={`/produtos/${product.slug}`} className="lg:col-span-5 vn-glass rounded-3xl p-3 sm:p-4 block group">
            <div className="relative aspect-[4/3] rounded-2xl bg-white overflow-hidden">
              <Image
                src={product.images[0]}
                alt=""
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 40vw"
                className="object-contain p-4 transition-transform duration-300 group-hover:scale-105"
              />
            </div>
            <div className="flex items-center justify-between gap-4 px-2 pt-4 pb-1">
              <div className="min-w-0">
                <p className="font-semibold text-vn-text line-clamp-2 leading-snug">{product.name}</p>
                <p className="text-xl font-bold text-vn-text mt-1">{formatCurrency(Number(product.salePrice ?? product.price))}</p>
              </div>
              <span className="flex-shrink-0 w-11 h-11 rounded-full bg-orange-500 text-vn-ink flex items-center justify-center">
                <ArrowRight className="w-5 h-5" aria-hidden />
              </span>
            </div>
          </Link>
        )}
      </div>
    </section>
  )
}
