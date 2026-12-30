import Link from 'next/link'
import { MapPin, Phone, Mail, MessageCircle } from 'lucide-react'
import { Logo } from './Logo'
import { WhatsAppContactLink } from './WhatsAppContactLink'
import { prisma } from '@/lib/prisma'

// Valores por omissão — usados quando o admin ainda não configurou nada em
// Configurações → Redes Sociais (para o site nunca ficar sem links).
const DEFAULT_FACEBOOK = 'https://www.facebook.com/share/1BTmc7b2QA/?mibextid=wwXIfr'
const DEFAULT_INSTAGRAM = 'https://www.instagram.com/versaodenegocioslda?utm_source=qr'
const DEFAULT_WHATSAPP_NUMBER = '244936902736'
const DEFAULT_WHATSAPP_URL = `https://wa.me/${DEFAULT_WHATSAPP_NUMBER}`
const GOOGLE_MAPS_URL = 'https://maps.app.goo.gl/Mw975jQMFGimy5Ln7?g_st=ic'

export async function Footer() {
  // Lido de Configurações → Redes Sociais (BD). Antes desta correcção, esta
  // página de configurações existia no admin mas não tinha qualquer efeito
  // — o rodapé usava sempre estes valores fixos no código.
  const social = await prisma.socialSettings.findUnique({ where: { id: 'singleton' } }).catch(() => null)

  const categories = await prisma.category
    .findMany({
      where: { active: true, isVisible: true, deletedAt: null, parentId: null },
      orderBy: { displayOrder: 'asc' },
      select: { name: true, slug: true },
      take: 6,
    })
    .catch(() => [])

  const columns = [
    {
      title: 'Loja',
      links: [
        { href: '/produtos', label: 'Todos os produtos' },
        ...categories.map((c) => ({ href: `/categoria/${c.slug}`, label: c.name })),
      ],
    },
    {
      title: 'Descobrir',
      links: [
        { href: '/cursos', label: 'Cursos' },
        { href: '/infoprodutos', label: 'Infoprodutos' },
        { href: '/lojas', label: 'Lojas parceiras' },
        { href: '/membros', label: 'Área de membros' },
        { href: '/produtor', label: 'Painel de produtor' },
        { href: '/conta/afiliado', label: 'Afiliados' },
      ],
    },
    {
      title: 'Ajuda',
      links: [
        { href: '/conta/pedidos', label: 'Os meus pedidos' },
        { href: '/conta', label: 'A minha conta' },
        { href: '/sobre', label: 'Sobre nós' },
        { href: '/contacto', label: 'Contacto' },
      ],
    },
  ]

  const whatsappUrl = social?.whatsapp || DEFAULT_WHATSAPP_URL

  const socialLinks = [
    {
      label: 'Facebook',
      href: social?.facebook || DEFAULT_FACEBOOK,
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
        </svg>
      ),
      bg: 'bg-blue-600',
    },
    {
      label: 'Instagram',
      href: social?.instagram || DEFAULT_INSTAGRAM,
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
          <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
        </svg>
      ),
      bg: 'bg-gradient-to-br from-purple-600 via-pink-500 to-orange-400',
    },
    {
      label: 'WhatsApp',
      href: whatsappUrl,
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
        </svg>
      ),
      bg: 'bg-green-500',
    },
    {
      label: 'Google Maps',
      href: GOOGLE_MAPS_URL,
      icon: (
        <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
        </svg>
      ),
      bg: 'bg-red-500',
    },
  ]

  return (
    <footer className="bg-vn-ink text-gray-300 mt-12 pb-24 md:pb-0 dark:border-t dark:border-vn-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_1.2fr] gap-8">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-1">
            <div className="mb-4">
              <Logo onDark />
            </div>
            <p className="text-sm leading-relaxed mb-4 max-w-xs">
              Produtos electrónicos importados, com preços justos e apoio de quem conhece o que vende.
            </p>
            {/* Social links */}
            <div className="flex gap-2 flex-wrap">
              {socialLinks.map((s) =>
                s.label === 'WhatsApp' ? (
                  <WhatsAppContactLink
                    key={s.label}
                    href={s.href}
                    aria-label={s.label}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-white transition-opacity hover:opacity-80 ${s.bg}`}
                  >
                    {s.icon}
                  </WhatsAppContactLink>
                ) : (
                  <a
                    key={s.label}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label}
                    className={`w-9 h-9 rounded-full flex items-center justify-center text-white transition-opacity hover:opacity-80 ${s.bg}`}
                  >
                    {s.icon}
                  </a>
                )
              )}
            </div>
          </div>

          {columns.map((col) => (
            <div key={col.title}>
              <h3 className="text-white font-semibold mb-4">{col.title}</h3>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-orange-400 transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          {/* Contact */}
          <div className="col-span-2 sm:col-span-1">
            <h3 className="text-white font-semibold mb-4">Contacto</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-0.5 text-orange-400 flex-shrink-0" />
                <a
                  href="https://maps.app.goo.gl/Mw975jQMFGimy5Ln7?g_st=ic"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-orange-400 transition-colors"
                >
                  Luanda, Angola
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-orange-400 flex-shrink-0" />
                <a href="tel:+244936902736" className="hover:text-orange-400 transition-colors">
                  +244 936 902 736
                </a>
              </li>
              <li className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-green-400 flex-shrink-0" />
                <WhatsAppContactLink href={whatsappUrl} className="hover:text-green-400 transition-colors">
                  WhatsApp
                </WhatsAppContactLink>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-orange-400 flex-shrink-0" />
                <a href="mailto:geral@vncomerce.com" className="hover:text-orange-400 transition-colors">
                  geral@vncomerce.com
                </a>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400">
          <p>© {new Date().getFullYear()} VN Commerce (vncomerce.com). Todos os direitos reservados.</p>
          <p>Desenvolvido em Angola 🇦🇴</p>
        </div>
      </div>
    </footer>
  )
}
