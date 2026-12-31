import { NextRequest, NextResponse } from 'next/server'
import { digitalDetail, fail, mine, notFound, noteContentChange, requireEditor, soldError } from '@/lib/courses/editor'
import { addPiece, deleteStoredFiles, filesReady, looksLike } from '@/lib/courses/files'
import { PIECE_BYTES } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string; ficheiro: string }> }

/**
 * Junta um pedaço ao ficheiro: `?de=` diz onde começa. Responde sempre com o
 * que já está guardado, para o navegador continuar daí se a ligação cair.
 */
export async function PUT(req: NextRequest, { params }: Params) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  if (!filesReady()) return fail('Ainda não é possível carregar ficheiros.', 503)
  const { id, ficheiro } = await params
  const file = await prisma.digitalFile.findFirst({ where: { id: ficheiro, productId: id, product: mine(editor) } })
  if (!file) return notFound()
  if (file.ready) return NextResponse.json({ stored: file.size, done: true })

  if (Number(req.headers.get('content-length')) > PIECE_BYTES) return fail('Pedaço muito grande.', 413)
  const piece = Buffer.from(await req.arrayBuffer())
  if (piece.length > PIECE_BYTES) return fail('Pedaço muito grande.', 413)
  const offset = Number(req.nextUrl.searchParams.get('de'))
  if (!Number.isInteger(offset) || offset < 0) return fail('Pedido inválido.')
  if (offset === 0 && piece.length > 0 && !looksLike(file.name, piece)) {
    await prisma.digitalFile.delete({ where: { id: file.id } })
    await deleteStoredFiles([file.id])
    return fail('O ficheiro está estragado ou não é do tipo que o nome diz.', 415)
  }

  const result = await addPiece(file.id, offset, piece, file.size)
  if (result.done) {
    await prisma.digitalFile.update({ where: { id: file.id }, data: { ready: true } })
    const current = await digitalDetail(editor, id)
    if (current) await noteContentChange(editor, current)
  }
  return NextResponse.json(result)
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const { id, ficheiro } = await params
  const current = await digitalDetail(editor, id)
  if (!current) return notFound()
  const files = [...current.files, ...current.modules.flatMap((m) => m.lessons.flatMap((l) => l.files))]
  const file = files.find((f) => f.id === ficheiro)
  if (!file) return notFound()
  // Quem já vendeu pode trocar: carrega primeiro o novo e depois apaga o antigo
  const others = current.files.filter((f) => f.ready && f.id !== file.id).length
  const problem = file.ready && current.kind === 'download' && others === 0 ? (current.status === 'venda' ? 'Carregue primeiro o ficheiro novo.' : soldError(editor, current, 'o ficheiro')) : ''
  if (problem) return fail(problem, 409)
  await prisma.digitalFile.delete({ where: { id: file.id } })
  await deleteStoredFiles([file.id])
  if (file.ready) await noteContentChange(editor, current)
  return NextResponse.json({ ok: true })
}
