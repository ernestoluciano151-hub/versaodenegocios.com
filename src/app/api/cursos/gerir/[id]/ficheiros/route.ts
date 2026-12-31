import { NextRequest, NextResponse } from 'next/server'
import { digitalDetail, fail, notFound, requireEditor } from '@/lib/courses/editor'
import { deleteStoredFiles, filesReady, hasRoomFor } from '@/lib/courses/files'
import { extensionOf, FILE_TYPES, MAX_FILE_BYTES, MAX_FILES, PARTNER_BYTES } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Começa a carregar um ficheiro. O conteúdo vai depois, aos pedaços, para /ficheiros/[ficheiro]. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const current = await digitalDetail(editor, (await params).id)
  if (!current) return notFound()
  if (!filesReady()) return fail('Ainda não é possível carregar ficheiros. Fale connosco.', 503)
  if (!rateLimit(`course-file:${editor.store?.id ?? editor.actor.userId}`, 60, 10 * 60_000).allowed) return fail('Carregou muitos ficheiros seguidos. Espere uns minutos.', 429)

  const body = await req.json().catch(() => null) as { name?: unknown; size?: unknown; lessonId?: unknown } | null
  const name = typeof body?.name === 'string' ? body.name.replace(/[\u0000-\u001f\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(-150) : ''
  const size = Number(body?.size)
  const lessonId = typeof body?.lessonId === 'string' ? body.lessonId : null
  if (/^(mp4|mov|avi|mkv|webm|m4v|wmv)$/.test(extensionOf(name))) return fail('Os vídeos carregam-se numa aula de vídeo, não aqui.')
  if (!(FILE_TYPES as readonly string[]).includes(extensionOf(name))) return fail('Use PDF, Word, Excel, PowerPoint, EPUB, ZIP, MP3, imagens ou texto.')
  if (!Number.isInteger(size) || size <= 0) return fail('O ficheiro está vazio.')
  if (size > MAX_FILE_BYTES) return fail('O ficheiro é muito pesado. O máximo é 500 MB.')
  if (lessonId ? !current.modules.some((m) => m.lessons.some((l) => l.id === lessonId)) : current.kind !== 'download') return fail('Não encontrámos essa aula.', 404)

  // Envios que ficaram a meio há mais de um dia
  const stale = await prisma.digitalFile.findMany({ where: { productId: current.id, ready: false, createdAt: { lt: new Date(Date.now() - 86_400_000) } }, select: { id: true } })
  if (stale.length > 0) {
    await prisma.digitalFile.deleteMany({ where: { id: { in: stale.map((f) => f.id) } } })
    await deleteStoredFiles(stale.map((f) => f.id))
  }

  if (await prisma.digitalFile.count({ where: { productId: current.id } }) >= MAX_FILES) return fail(`Pode ter até ${MAX_FILES} ficheiros.`, 409)
  if (editor.store) {
    const used = await prisma.digitalFile.aggregate({ where: { product: { storeId: editor.store.id } }, _sum: { size: true } })
    if ((used._sum.size ?? 0) + size > PARTNER_BYTES) return fail('Já usou os 5 GB da sua loja. Fale connosco se precisar de mais.', 409)
  }
  if (!(await hasRoomFor(size))) return fail('Não há espaço para este ficheiro. Fale connosco.', 507)

  const file = await prisma.digitalFile.create({ data: { productId: current.id, lessonId, name, size }, select: { id: true } })
  return NextResponse.json(file, { status: 201 })
}
