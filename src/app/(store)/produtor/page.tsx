import type { Metadata } from 'next'
import Link from 'next/link'
import { BookOpen, FileText, Link2, Lock, Wallet } from 'lucide-react'
import { formatRate } from '@/lib/affiliate/commission'
import { DEFAULT_FEE } from '@/lib/stores'

export const metadata: Metadata = { title: 'Vender cursos e infoprodutos', description: 'Venda os seus cursos, livros digitais e modelos na VN Commerce.' }

const POINTS = [
  { icon: BookOpen, title: 'Cursos com aulas', text: 'Aulas em vídeo ou em texto, por módulos, com ficheiros para descarregar. Pode dar um certificado no fim.' },
  { icon: FileText, title: 'Infoprodutos', text: 'Livros digitais, modelos, folhas de cálculo e guias, prontos a descarregar.' },
  { icon: Lock, title: 'Só abre quem pagou', text: 'O acesso abre depois de o pagamento ser confirmado, durante o tempo que escolher.' },
  { icon: Wallet, title: 'O valor entra no seu saldo', text: `Nós recebemos o pagamento. De cada venda ficam ${formatRate(DEFAULT_FEE)} para a VN Commerce e o resto é seu.` },
  { icon: Link2, title: 'Afiliados, se quiser', text: 'Outras pessoas podem divulgar o que vende. É você que escolhe a comissão.' },
]
const STEPS = ['Peça para abrir a sua loja. Só precisa do nome, do telefone e do NIF.', 'Depois de aprovarmos, crie o curso ou carregue os ficheiros.', 'Envie para revisão. Quando estiver tudo certo, fica à venda.']

export default function ProdutorPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-10 space-y-10">
      <header className="vn-glass rounded-3xl p-6 sm:p-12">
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-vn-text text-balance">Venda o que sabe na VN Commerce</h1>
        <p className="text-vn-muted mt-3 mb-7 max-w-prose">Ponha os seus cursos e livros digitais à venda numa loja em kwanzas. Nós tratamos do pagamento e de dar o acesso a quem comprou.</p>
        <Link href="/conta/loja?aba=cursos&vender=cursos" className="vn-btn">Começar a vender</Link>
      </header>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {POINTS.map(({ icon: Icon, title, text }) => (
          <li key={title} className="vn-card p-5 sm:p-6">
            <span className="w-11 h-11 rounded-2xl bg-orange-500/15 text-vn-accent flex items-center justify-center mb-4"><Icon className="w-5 h-5" aria-hidden /></span>
            <h2 className="font-bold text-vn-text">{title}</h2><p className="text-sm text-vn-muted mt-1">{text}</p>
          </li>
        ))}
      </ul>
      <section>
        <h2 className="vn-title mb-5">Como funciona</h2>
        <ol className="grid sm:grid-cols-3 gap-4 sm:gap-6">
          {STEPS.map((step, i) => <li key={step} className="vn-card p-5 flex gap-4"><span className="w-9 h-9 rounded-full bg-orange-500 text-vn-ink font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span><span className="text-sm text-vn-text">{step}</span></li>)}
        </ol>
      </section>
    </div>
  )
}
