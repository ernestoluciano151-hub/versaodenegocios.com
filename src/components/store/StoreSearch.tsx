import { Search } from 'lucide-react'

/** Campo de pesquisa que funciona pelo endereço (`?q=`), sem JavaScript. */
export function StoreSearch({ label, defaultValue, hidden = {} }: { label: string; defaultValue: string; hidden?: Record<string, string> }) {
  return (
    <form role="search" className="relative w-full sm:max-w-md">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-vn-muted" aria-hidden />
      {Object.entries(hidden).map(([name, value]) => value && <input key={name} type="hidden" name={name} value={value} />)}
      <input type="search" name="q" aria-label={label} placeholder={label} defaultValue={defaultValue} maxLength={80} className="vn-input" style={{ paddingLeft: '2.75rem', minHeight: '3rem' }} />
    </form>
  )
}
