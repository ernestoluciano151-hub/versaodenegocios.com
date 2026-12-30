export const revalidate = 300
import type { Metadata } from 'next'
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import { WhatsAppContactLink } from '@/components/store/WhatsAppContactLink'
import { prisma } from '@/lib/prisma'
import { ContactForm } from './ContactForm'

export const metadata: Metadata = { title: 'Contacto', description: 'Fale com a VN Commerce por WhatsApp, telefone ou email.' }

export default async function ContactoPage() {
  const social = await prisma.socialSettings.findUnique({ where: { id: 'singleton' }, select: { whatsapp: true } }).catch(() => null)

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-14">
      <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-vn-text">Fale connosco</h1>
      <p className="text-vn-muted mt-2 mb-8">O WhatsApp é a forma mais rápida de nos encontrar.</p>

      <div className="grid md:grid-cols-5 gap-6 items-start">
        <div className="md:col-span-2 space-y-5">
          <WhatsAppContactLink href={social?.whatsapp || 'https://wa.me/244936902736'} className="vn-btn w-full">
            <MessageCircle className="w-5 h-5" aria-hidden />
            Abrir o WhatsApp
          </WhatsAppContactLink>
          <ul className="vn-card p-5 space-y-4 text-vn-text">
            <li className="flex gap-3">
              <Phone className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
              <a href="tel:+244936902736" className="hover:text-vn-accent">+244 936 902 736</a>
            </li>
            <li className="flex gap-3">
              <Mail className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
              <a href="mailto:geral@vncomerce.com" className="hover:text-vn-accent break-all">geral@vncomerce.com</a>
            </li>
            <li className="flex gap-3">
              <MapPin className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
              Luanda, Angola
            </li>
            <li className="flex gap-3">
              <Clock className="w-5 h-5 flex-shrink-0 text-vn-accent" aria-hidden />
              <span>
                Segunda a sexta, das 8h às 18h
                <br />
                Sábado, das 9h às 13h
              </span>
            </li>
          </ul>
        </div>

        <section className="md:col-span-3 vn-card p-5 sm:p-7">
          <h2 className="text-lg font-bold text-vn-text mb-5">Envie uma mensagem</h2>
          <ContactForm />
        </section>
      </div>
    </div>
  )
}
