'use client'

interface Props<T extends string> {
  options: readonly { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}

/** Botões lado a lado para escolher uma vista. */
export function Segmented<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <div className="inline-flex max-w-full gap-1 bg-vn-hover rounded-full p-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => { if (o.value !== value) onChange(o.value) }}
          aria-pressed={value === o.value}
          className={`px-4 py-1.5 text-sm font-medium rounded-full whitespace-nowrap ${value === o.value ? 'bg-vn-solid text-vn-text shadow-sm' : 'text-vn-muted hover:text-vn-text'}`}
        >
          {o.label}{o.count ? ` (${o.count})` : ''}
        </button>
      ))}
    </div>
  )
}
