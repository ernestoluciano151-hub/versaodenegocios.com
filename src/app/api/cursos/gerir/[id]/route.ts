import { NextRequest, NextResponse } from 'next/server'
import { digitalDetail, fail, notFound, removeDigital, requireEditor, setSelling, updateDigital } from '@/lib/courses/editor'
import { digitalError, readDigital } from '@/lib/courses/rules'
import { isOwnImage } from '@/lib/stores/products'

export const dynamic = 'force-dynamic'

type Params = { params: Promise<{ id: string }> }

export async function GET(req: NextRequest, { params }: Params) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const detail = await digitalDetail(editor, (await params).id)
  return detail ? NextResponse.json(detail) : notFound()
}

/** Guarda a página de venda, ou só `{ selling }` para pôr à venda e tirar. */
export async function PATCH(req: NextRequest, { params }: Params) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const current = await digitalDetail(editor, (await params).id)
  if (!current) return notFound()

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  if (typeof body?.selling === 'boolean') {
    const problem = await setSelling(editor, current, body.selling)
    return problem ? fail(problem) : NextResponse.json({ ok: true })
  }
  const input = readDigital(current.kind, body)
  const problem = digitalError(current.kind, input)
  if (problem) return fail(problem)
  if (input.images.some((url) => !isOwnImage(url, process.env.CLOUDINARY_CLOUD_NAME))) return fail('Carregue a capa a partir do seu aparelho.')
  if (current.status === 'venda' && input.images.length === 0) return fail('Ponha uma imagem de capa.')
  return NextResponse.json({ ok: true, review: await updateDigital(editor, current, input) })
}

export async function DELETE(req: NextRequest, { params }: Params) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const current = await digitalDetail(editor, (await params).id)
  if (!current) return notFound()
  await removeDigital(editor, current)
  return NextResponse.json({ ok: true })
}
