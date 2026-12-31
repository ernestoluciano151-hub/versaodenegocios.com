import { NextRequest, NextResponse } from 'next/server'
import { getViewer, roleFor } from '@/lib/courses/access'
import { filesReady, readFileStream, storedSize } from '@/lib/courses/files'
import { logError } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Descarrega um ficheiro. Só para quem comprou, para o autor e para a equipa. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer(req)
  const file = await prisma.digitalFile.findFirst({ where: { id: (await params).id, ready: true }, include: { lesson: { select: { preview: true } } } })
  // A mesma resposta para "não existe" e "não é seu"
  const allowed = file && (file.lesson?.preview || await roleFor(viewer, file.productId))
  if (!file || !allowed) return NextResponse.json({ error: 'Não encontrámos este ficheiro na sua área de membros. Entre na conta com que o comprou.' }, { status: 404 })
  if (viewer.customerId && !rateLimit(`course-download:${viewer.customerId}`, 60, 10 * 60_000).allowed) {
    return NextResponse.json({ error: 'Descarregou muitos ficheiros seguidos. Espere uns minutos.' }, { status: 429 })
  }
  if (!filesReady() || await storedSize(file.id) !== file.size) {
    logError(new Error(`Falta o ficheiro ${file.id}`), 'courses:file-missing')
    return NextResponse.json({ error: 'Não conseguimos abrir este ficheiro. Fale connosco.' }, { status: 500 })
  }
  const plain = file.name.normalize('NFD').replace(/[^\x20-\x7e]/g, '').replace(/["\\]/g, '')
  return new NextResponse(readFileStream(file.id), {
    headers: {
      'Content-Type': 'application/octet-stream', 'Content-Length': String(file.size), 'Cache-Control': 'private, no-store',
      'Content-Disposition': `attachment; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(file.name).replace(/['()]/g, escape)}`,
    },
  })
}
