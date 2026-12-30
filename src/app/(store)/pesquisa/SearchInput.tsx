'use client'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { Search, Loader2 } from 'lucide-react'

export function SearchInput({ initialValue = '' }: { initialValue?: string }) {
  const [value, setValue] = useState(initialValue)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const q = value.trim()
    if (!q) return
    startTransition(() => {
      router.push(`/pesquisa?q=${encodeURIComponent(q)}`)
    })
  }

  return (
    <form onSubmit={handleSubmit} className="relative">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-vn-muted" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={e => setValue(e.target.value)}
        placeholder="Ex.: MacBook"
        aria-label="Pesquisar produtos"
        className="vn-input rounded-full h-14 pl-12 pr-32"
        autoFocus
      />
      <button
        type="submit"
        disabled={isPending || value.trim().length < 2}
        className="vn-btn absolute right-1.5 top-1.5 min-h-11 px-5"
      >
        {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Pesquisar'}
      </button>
    </form>
  )
}
