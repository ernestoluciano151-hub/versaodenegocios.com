'use client'

import { Minus, Plus } from 'lucide-react'

interface Props {
  value: number
  max: number
  /** Mínimo 0 deixa retirar o produto do carrinho com o botão "menos" */
  min?: number
  onChange: (value: number) => void
}

export function QuantityStepper({ value, max, min = 0, onChange }: Props) {
  const button = 'w-10 h-10 flex items-center justify-center rounded-full hover:bg-vn-hover disabled:opacity-40'
  return (
    <div className="inline-flex items-center rounded-full border border-vn-border bg-vn-solid text-vn-text">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} className={button} aria-label="Menos um">
        <Minus className="w-4 h-4" aria-hidden />
      </button>
      <span className="w-7 text-center text-sm font-bold" aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} className={button} aria-label="Mais um">
        <Plus className="w-4 h-4" aria-hidden />
      </button>
    </div>
  )
}
