import { NextRequest, NextResponse } from 'next/server'
import { digitalDetail, fail, notFound, noteContentChange, refreshVideo, requireEditor } from '@/lib/courses/editor'
import { MAX_VIDEO_SECONDS, PARTNER_VIDEO_SECONDS } from '@/lib/courses/rules'
import { createVideoUpload, deleteVideo, StreamError, streamReady } from '@/lib/courses/stream'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 20 * 1024 ** 3

async function find(req: NextRequest, id: string) {
  const { error, editor } = await requireEditor(req)
  if (error) return { error }
  const current = await digitalDetail(editor, id)
  if (!current) return { error: notFound() }
  const body = await req.json().catch(() => null) as { lessonId?: unknown; size?: unknown; seconds?: unknown; videoId?: unknown } | null
  const lesson = await prisma.courseLesson.findFirst({ where: { id: String(body?.lessonId), kind: 'video', module: { productId: current.id } } })
  if (!lesson) return { error: fail('Não encontrámos essa aula.', 404) }
  return { error: null, editor, current, body, lesson }
}

/** Prepara o envio de um vídeo. Devolve o endereço para onde o navegador o manda. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, editor, body, lesson } = await find(req, (await params).id)
  if (error) return error
  if (!streamReady()) return fail('Os vídeos ainda não estão ligados. Por agora use aulas de texto e ficheiros.', 503)
  if (!rateLimit(`course-video:${editor.store?.id ?? editor.actor.userId}`, 40, 3600_000).allowed) return fail('Enviou muitos vídeos seguidos. Espere um pouco.', 429)

  const size = Number(body?.size)
  if (!Number.isInteger(size) || size <= 0) return fail('Escolha um vídeo.')
  if (size > MAX_BYTES) return fail('O vídeo é muito pesado. O máximo é 20 GB.')
  // Sem duração (o navegador não abre todos os formatos) reserva-se o máximo
  const known = Number(body?.seconds)
  const seconds = known > 0 ? Math.ceil(known) : MAX_VIDEO_SECONDS
  if (seconds > MAX_VIDEO_SECONDS) return fail('Cada vídeo pode ter até 4 horas. Divida-o em partes.')

  if (editor.store) {
    const used = await prisma.courseLesson.aggregate({ where: { id: { not: lesson.id }, videoId: { not: null }, module: { product: { storeId: editor.store.id } } }, _sum: { duration: true } })
    if ((used._sum.duration ?? 0) + (known > 0 ? seconds : 0) > PARTNER_VIDEO_SECONDS) return fail('Já usou as 10 horas de vídeo da sua loja. Fale connosco se precisar de mais.', 409)
  }

  try {
    const { uploadUrl, videoId } = await createVideoUpload({ size, name: `${lesson.title} (${lesson.id})`, maxSeconds: seconds + 60 })
    // O vídeo que já lá está continua a ver-se até o novo chegar inteiro
    await prisma.courseLesson.update({ where: { id: lesson.id }, data: { nextVideoId: videoId, ...(lesson.videoId ? {} : { videoState: 'uploading' as const }) } })
    if (lesson.nextVideoId) await deleteVideo(lesson.nextVideoId)
    return NextResponse.json({ uploadUrl, videoId })
  } catch (err) {
    if (err instanceof StreamError) return fail(err.message, 502)
    throw err
  }
}

/** O navegador acabou de enviar: passa a usar este vídeo e vê em que ponto está. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, editor, current, body, lesson } = await find(req, (await params).id)
  if (error) return error
  if (!lesson.nextVideoId || body?.videoId !== lesson.nextVideoId) return fail('Este envio já não conta. Carregue o vídeo outra vez.', 409)
  const next = { videoId: lesson.nextVideoId, nextVideoId: null, videoState: 'processing' as const, videoHost: null, duration: 0 }
  const { count } = await prisma.courseLesson.updateMany({ where: { id: lesson.id, nextVideoId: lesson.nextVideoId }, data: next })
  if (count === 0) return fail('Este envio já não conta. Carregue o vídeo outra vez.', 409)
  if (lesson.videoId) await deleteVideo(lesson.videoId)
  const now = await refreshVideo({ ...lesson, ...next })
  await noteContentChange(editor, current)
  return NextResponse.json({ state: now.videoState })
}
