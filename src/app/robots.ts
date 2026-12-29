import type { MetadataRoute } from 'next'

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://vncomerce.com'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // "/conta$" e "/conta/" em vez de "/conta", que também bloqueava /contacto.
      disallow: ['/admin', '/api/', '/conta$', '/conta/', '/carrinho', '/checkout', '/pagamento/', '/pesquisa'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
