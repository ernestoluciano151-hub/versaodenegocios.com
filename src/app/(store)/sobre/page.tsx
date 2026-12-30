import type { Metadata } from 'next'
import Link from 'next/link'
import { Banknote, MessageCircle, Truck } from 'lucide-react'

export const metadata: Metadata = {
  title: 'Sobre nós',
  description: 'A VN Commerce é uma loja angolana de produtos electrónicos importados, com entrega em Luanda.',
}

const POINTS = [
  { icon: Truck, title: 'Entregamos em Luanda', text: 'Depois de encomendar, ligamos para combinar o dia e a hora.' },
  { icon: Banknote, title: 'Pode pagar quando receber', text: 'Paga em dinheiro na entrega ou, se preferir, por transferência bancária.' },
  { icon: MessageCircle, title: 'Fala com pessoas', text: 'Antes ou depois de comprar, respondemos pelo WhatsApp e pelo telefone.' },
]

export default function SobrePage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-16">
      <div className="max-w-2xl">
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-vn-text">Tecnologia importada, à venda em Luanda</h1>
        <p className="text-lg text-vn-muted mt-5">
          A VN Commerce é uma loja angolana de produtos electrónicos importados. Temos computadores, telemóveis, acessórios e equipamento para a casa.
        </p>
        <p className="text-lg text-vn-muted mt-4">
          Em cada produto dizemos o estado em que está, a garantia que tem e quantas unidades temos. Se não encontrar o que procura, diga-nos e tentamos importar para si.
        </p>
      </div>

      <ul className="grid md:grid-cols-3 gap-4 my-10">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="vn-card p-6">
            <Icon className="w-7 h-7 text-vn-accent mb-4" aria-hidden />
            <h2 className="font-bold text-vn-text mb-1">{title}</h2>
            <p className="text-vn-muted">{text}</p>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-3">
        <Link href="/produtos" className="vn-btn">Ver produtos</Link>
        <Link href="/contacto" className="vn-btn-soft">Falar connosco</Link>
      </div>
    </div>
  )
}
