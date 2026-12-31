import { FileDown } from 'lucide-react'
import { sizeLabel } from '@/lib/courses/rules'
import type { loadLesson } from '@/lib/courses/classroom'
import { VideoPlayer } from './VideoPlayer'

export function FileList({ files }: { files: { id: string; name: string; size: number }[] }) {
  return (
    <ul className="grid sm:grid-cols-2 gap-3">
      {files.map((f) => (
        <li key={f.id}>
          <a href={`/api/membros/ficheiros/${f.id}`} className="vn-card flex items-center gap-3 p-4 hover:border-orange-500">
            <span className="w-10 h-10 rounded-xl bg-orange-500/15 text-vn-accent flex items-center justify-center flex-shrink-0"><FileDown className="w-5 h-5" aria-hidden /></span>
            <span className="min-w-0 text-sm"><span className="block font-semibold text-vn-text break-words">{f.name}</span><span className="text-vn-muted">Descarregar, {sizeLabel(f.size)}</span></span>
          </a>
        </li>
      ))}
    </ul>
  )
}

/** O conteúdo de uma aula: vídeo, texto e ficheiros. */
export function LessonView({ lesson, start = 0, track = false }: { lesson: NonNullable<Awaited<ReturnType<typeof loadLesson>>>; start?: number; track?: boolean }) {
  const { video } = lesson
  return (
    <div className="space-y-6">
      {video && 'src' in video && <VideoPlayer key={lesson.id} src={video.src} title={lesson.title} lessonId={lesson.id} start={start} track={track} />}
      {video && !('src' in video) && (
        <div className="aspect-video rounded-3xl bg-vn-hover flex items-center justify-center p-6 text-center">
          <p className="text-vn-muted max-w-sm">{'waiting' in video ? 'Este vídeo está a ser preparado. Volte daqui a uns minutos.' : 'Não conseguimos abrir este vídeo agora. Tente de novo daqui a pouco.'}</p>
        </div>
      )}
      {lesson.text && <div className="vn-card p-5 sm:p-7"><p className="text-vn-text leading-relaxed whitespace-pre-wrap break-words max-w-prose">{lesson.text}</p></div>}
      {lesson.files.length > 0 && <section><h2 className="font-bold text-vn-text mb-3">Ficheiros da aula</h2><FileList files={lesson.files} /></section>}
    </div>
  )
}
