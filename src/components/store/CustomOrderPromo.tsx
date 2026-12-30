import Link from 'next/link'
import { ArrowRight, Camera, Globe2, MessageCircle } from 'lucide-react'

// Encomendas personalizadas: o cliente pede um produto que não está no
// catálogo e a equipa trata da importação.
const STEPS = [
  { icon: Camera, text: 'Envie uma foto ou o link do produto' },
  { icon: MessageCircle, text: 'Receba o orçamento e decida com calma' },
  { icon: Globe2, text: 'Nós importamos da China, EUA, Portugal ou Brasil' },
]

export function CustomOrderPromo() {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-vn-ink border border-white/10 p-6 sm:p-10 lg:p-12 grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
      <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-[radial-gradient(circle,rgba(254,104,1,0.35),transparent_70%)] pointer-events-none" />
      <div className="relative">
        <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug text-balance">
          Não encontrou o que procura? Nós encomendamos por si.
        </h2>
        <p className="mt-3 text-gray-300 leading-relaxed">
          Diga-nos que produto quer. Tratamos da importação e pode acompanhar o pedido do início ao fim.
        </p>
        <Link href="/conta/encomendas-personalizadas" className="vn-btn mt-6">
          Pedir um produto <ArrowRight className="w-4 h-4" aria-hidden />
        </Link>
      </div>
      <ol className="relative space-y-3">
        {STEPS.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-4 rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-sm font-medium text-gray-100">
            <Icon className="w-5 h-5 flex-shrink-0 text-orange-400" aria-hidden />
            {text}
          </li>
        ))}
      </ol>
    </section>
  )
}
