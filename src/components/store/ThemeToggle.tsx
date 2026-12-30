'use client'

import { Moon, Sun } from 'lucide-react'
import { DARK_MODE_ENABLED, THEME_KEY } from '@/lib/theme'

export function ThemeToggle({ className = '' }: { className?: string }) {
  if (!DARK_MODE_ENABLED) return null

  function toggle() {
    const dark = document.documentElement.classList.toggle('dark')
    try {
      localStorage.setItem(THEME_KEY, dark ? 'dark' : 'light')
    } catch {
      // navegação privada: o tema muda na mesma, só não fica guardado
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`p-2.5 rounded-full text-vn-muted hover:text-vn-accent hover:bg-vn-hover ${className}`}
      aria-label="Mudar entre modo claro e escuro"
    >
      <Moon className="w-5 h-5 dark:hidden" aria-hidden />
      <Sun className="w-5 h-5 hidden dark:block" aria-hidden />
    </button>
  )
}
