import Link from 'next/link'
import Image from 'next/image'
import { Search } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-screen bg-vn-hover flex flex-col items-center justify-center px-4">
      <div className="text-center max-w-md">
        <div className="w-16 h-16 bg-orange-500/15 rounded-2xl flex items-center justify-center mx-auto mb-6">
          <Image src="/logo-vidro.png" className="w-8 h-8 text-vn-accent" alt="VN Commerce" width={24} height={24} />
        </div>
        <h1 className="text-6xl font-bold text-vn-text mb-2">404</h1>
        <h2 className="text-xl font-semibold text-vn-text mb-3">Página não encontrada</h2>
        <p className="text-vn-muted mb-8">A página que procura não existe ou foi removida.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/"
            className="px-6 py-3 bg-orange-500 text-vn-ink font-medium rounded-full hover:bg-orange-400 transition-colors"
          >
            Ir para a homepage
          </Link>
          <Link
            href="/produtos"
            className="px-6 py-3 border border-vn-border text-vn-text font-medium rounded-xl hover:bg-vn-hover transition-colors flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" /> Ver produtos
          </Link>
        </div>
      </div>
    </div>
  )
}
