import type { EditorStatus } from '@/lib/courses/editor'

const LOOK: Record<EditorStatus, { text: string; style: string }> = {
  rascunho: { text: 'Rascunho', style: 'bg-vn-hover text-vn-muted' },
  revisao: { text: 'Em revisão', style: 'bg-orange-500/15 text-vn-accent' },
  corrigir: { text: 'Precisa de correcção', style: 'bg-red-500/10 text-red-700 dark:text-red-300' },
  pausa: { text: 'Fora da venda', style: 'bg-vn-hover text-vn-muted' },
  venda: { text: 'À venda', style: 'bg-green-500/10 text-green-700 dark:text-green-300' },
}

export function StatusBadge({ status }: { status: EditorStatus }) {
  const { text, style } = LOOK[status]
  return <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${style}`}>{text}</span>
}
