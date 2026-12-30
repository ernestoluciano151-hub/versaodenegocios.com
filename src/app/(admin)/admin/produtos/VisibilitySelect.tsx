'use client'

import { useState } from 'react'
import { Eye, EyeOff, Settings, Package, BookOpen, Lock, Star, Archive, ChevronDown } from 'lucide-react'

type Visibility = 'visible' | 'hidden' | 'maintenance' | 'out_of_stock' | 'catalog_only' | 'members_only' | 'affiliates_only' | 'archived'

const OPTIONS: { value: Visibility; label: string; icon: React.ElementType; color: string; bg: string }[] = [
  { value: 'visible',        label: 'Visível na loja',         icon: Eye,        color: 'text-green-700 dark:text-green-300',  bg: 'bg-green-500/10 border-green-500/30' },
  { value: 'hidden',         label: 'Oculto da loja',          icon: EyeOff,     color: 'text-vn-muted',   bg: 'bg-vn-hover border-vn-border' },
  { value: 'maintenance',    label: 'Em manutenção',           icon: Settings,   color: 'text-yellow-700 dark:text-yellow-300', bg: 'bg-yellow-500/10 border-yellow-500/30' },
  { value: 'out_of_stock',   label: 'Esgotado',                icon: Package,    color: 'text-red-700 dark:text-red-300',    bg: 'bg-red-500/10 border-red-500/30' },
  { value: 'catalog_only',   label: 'Apenas catálogo',         icon: BookOpen,   color: 'text-blue-700 dark:text-blue-300',   bg: 'bg-blue-500/10 border-blue-500/30' },
  { value: 'members_only',   label: 'Apenas registados',       icon: Lock,       color: 'text-purple-700 dark:text-purple-300', bg: 'bg-purple-500/10 border-purple-500/30' },
  { value: 'affiliates_only',label: 'Apenas afiliados',        icon: Star,       color: 'text-vn-accent', bg: 'bg-orange-500/10 border-orange-500/40' },
  { value: 'archived',       label: 'Arquivado',               icon: Archive,    color: 'text-vn-muted',   bg: 'bg-vn-hover border-vn-border' },
]

interface Props {
  productId: string
  initialVisibility: Visibility
}

export function VisibilitySelect({ productId, initialVisibility }: Props) {
  const [visibility, setVisibility] = useState<Visibility>(initialVisibility)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  const current = OPTIONS.find(o => o.value === visibility) || OPTIONS[0]
  const Icon = current.icon

  async function change(val: Visibility) {
    setLoading(true)
    setOpen(false)
    try {
      const res = await fetch(`/api/admin/products/${productId}/visibility`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ visibility: val }),
      })
      if (res.ok) setVisibility(val)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(o => !o)}
        disabled={loading}
        className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border text-xs font-medium transition-colors disabled:opacity-50 ${current.bg} ${current.color}`}
      >
        <Icon className="w-3.5 h-3.5" />
        <span className="hidden lg:inline">{current.label}</span>
        <ChevronDown className="w-3 h-3" />
      </button>

      {open && (
        <div className="absolute top-full mt-1 left-0 z-30 bg-vn-solid rounded-3xl border border-vn-border shadow-xl py-1 min-w-48">
          {OPTIONS.map(opt => {
            const OptIcon = opt.icon
            return (
              <button
                key={opt.value}
                onClick={() => change(opt.value)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-vn-hover transition-colors ${opt.value === visibility ? 'font-semibold' : ''}`}
              >
                <OptIcon className={`w-4 h-4 ${opt.color}`} />
                <span className={opt.color}>{opt.label}</span>
                {opt.value === visibility && <span className="ml-auto text-vn-accent">✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
