import type { MetadataRoute } from 'next'
import { prisma } from '@/lib/prisma'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

// Lido da base de dados a cada pedido: um produto novo ou escondido no admin
// reflecte-se logo, sem esperar pela próxima publicação. Se a base de dados
// falhar, o erro segue (500) de propósito — o Google volta a tentar, em vez
// de receber um sitemap incompleto.
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Mesmas condições das páginas de produto e de categoria, para nunca
  // listar endereços que respondem 404.
  const [products, categories] = await Promise.all([
    prisma.product.findMany({
      where: { active: true, visibility: 'visible', deletedAt: null },
      select: { slug: true, updatedAt: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.category.findMany({
      where: { active: true, isVisible: true, deletedAt: null },
      select: { slug: true, updatedAt: true },
      orderBy: { displayOrder: 'asc' },
    }),
  ])

  return [
    { url: SITE_URL },
    { url: `${SITE_URL}/produtos` },
    { url: `${SITE_URL}/sobre` },
    { url: `${SITE_URL}/contacto` },
    ...categories.map((c) => ({ url: `${SITE_URL}/categoria/${encodeURIComponent(c.slug)}`, lastModified: c.updatedAt })),
    ...products.map((p) => ({ url: `${SITE_URL}/produtos/${encodeURIComponent(p.slug)}`, lastModified: p.updatedAt })),
  ]
}
