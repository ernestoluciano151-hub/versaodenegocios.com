import type { MetadataRoute } from 'next'
import { productHref, SECTION } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'
import { OPEN_PARTNER } from '@/lib/stores'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

// Lido da base de dados a cada pedido: um produto novo ou escondido no admin
// reflecte-se logo, sem esperar pela próxima publicação. Se a base de dados
// falhar, o erro segue (500) de propósito — o Google volta a tentar, em vez
// de receber um sitemap incompleto.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Mesmas condições das páginas de produto e de categoria, para nunca
  // listar endereços que respondem 404.
  const [products, categories, stores] = await Promise.all([
    prisma.product.findMany({
      where: { active: true, visibility: 'visible', deletedAt: null },
      select: { slug: true, updatedAt: true, kind: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({
      where: { active: true, isVisible: true, deletedAt: null },
      select: { slug: true, updatedAt: true },
      orderBy: { displayOrder: 'asc' },
    }),
    prisma.store.findMany({ where: OPEN_PARTNER, select: { slug: true } }),
  ])

  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/produtos` },
    { url: `${SITE_URL}/sobre` },
    { url: `${SITE_URL}/contacto` },
    ...categories.map((c) => ({ url: `${SITE_URL}/categoria/${encodeURIComponent(c.slug)}`, lastModified: c.updatedAt })),
    ...(stores.length > 0 ? [{ url: `${SITE_URL}/lojas` }] : []),
    ...stores.map((s) => ({ url: `${SITE_URL}/lojas/${encodeURIComponent(s.slug)}` })),
    ...(['course', 'download'] as const).filter((kind) => products.some((p) => p.kind === kind)).map((kind) => ({ url: `${SITE_URL}${SECTION[kind].path}` })),
    ...products.map((p) => ({ url: `${SITE_URL}${productHref(p.kind, encodeURIComponent(p.slug))}`, lastModified: p.updatedAt })),
  ]
}
