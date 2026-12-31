'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import Link from 'next/link'
import { CircleCheck, CirclePlay, FileText } from 'lucide-react'
import { count, durationLabel } from '@/lib/courses/rules'

interface Progress { done: Set<string>; mark: (lessonId: string, value: boolean) => void }
const ProgressContext = createContext<Progress>({ done: new Set(), mark: () => {} })
export const useProgress = () => useContext(ProgressContext)

/** O que já foi visto: o que veio do servidor mais o que mudou neste ecrã, para aparecer logo. */
export function ClassroomProgress({ seen, children }: { seen: string[]; children: React.ReactNode }) {
  const [changes, setChanges] = useState<Record<string, boolean>>({})
  const mark = useCallback((lessonId: string, value: boolean) => setChanges((c) => ({ ...c, [lessonId]: value })), [])
  const value = useMemo(() => {
    const done = new Set(seen)
    for (const [id, isDone] of Object.entries(changes)) if (isDone) done.add(id); else done.delete(id)
    return { done, mark }
  }, [seen, changes, mark])
  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>
}

/** Só aparece quando todas as aulas estão vistas. */
export function WhenFinished({ lessonIds, children }: { lessonIds: string[]; children: React.ReactNode }) {
  const { done } = useProgress()
  return lessonIds.every((id) => done.has(id)) ? children : null
}

interface Lesson { id: string; title: string; kind: string; duration: number }

export function LessonList({ slug, currentId, modules, track }: { slug: string; currentId: string; modules: { id: string; title: string; lessons: Lesson[] }[]; track: boolean }) {
  const { done } = useProgress()
  const lessons = modules.flatMap((m) => m.lessons)
  const seen = lessons.filter((l) => done.has(l.id)).length
  const percent = Math.round((seen / lessons.length) * 100)

  return (
    <aside className="vn-card overflow-hidden lg:sticky lg:top-24" aria-label="Aulas">
      <div className="p-5 border-b border-vn-border">
        <h2 className="font-bold text-vn-text">Aulas</h2>
        {track ? <><progress value={percent} max={100} className="vn-progress mt-3" aria-label={`Já viu ${percent}%`} /><p className="text-sm text-vn-muted mt-1.5">{seen} de {count(lessons.length, 'aula vista', 'aulas vistas')}</p></> : <p className="text-sm text-vn-muted">{count(lessons.length, 'aula', 'aulas')}</p>}
      </div>
      <nav className="lg:max-h-[60vh] overflow-y-auto" aria-label="Aulas do curso">
        {modules.filter((m) => m.lessons.length > 0).map((m) => (
          <div key={m.id}>
            <h3 className="px-5 pt-4 pb-1 text-sm font-semibold text-vn-muted break-words">{m.title}</h3>
            <ul className="px-2 pb-2">
              {m.lessons.map((l) => {
                const here = l.id === currentId
                const Icon = done.has(l.id) ? CircleCheck : l.kind === 'video' ? CirclePlay : FileText
                return (
                  <li key={l.id}>
                    <Link href={`/membros/${slug}?aula=${l.id}`} aria-current={here ? 'page' : undefined} className={`flex items-start gap-3 rounded-2xl px-3 py-2.5 text-sm ${here ? 'bg-orange-500 text-vn-ink font-semibold' : 'text-vn-text hover:bg-vn-hover'}`}>
                      <Icon className={`w-5 h-5 flex-shrink-0 ${here ? '' : done.has(l.id) ? 'text-green-700 dark:text-green-300' : 'text-vn-muted'}`} aria-hidden />
                      <span className="min-w-0 flex-1 break-words">{l.title}{done.has(l.id) && <span className="sr-only">, já vista</span>}</span>
                      {l.duration > 0 && <span className={`whitespace-nowrap ${here ? '' : 'text-vn-muted'}`}>{durationLabel(l.duration)}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
