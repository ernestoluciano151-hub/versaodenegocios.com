import { NextRequest, NextResponse } from 'next/server'
import { createDigital, fail, listDigital, requireEditor } from '@/lib/courses/editor'
import { digitalError, isDigital, readDigital } from '@/lib/courses/rules'
import { prisma } from '@/lib/prisma'
import { isOwnImage } from '@/lib/stores/products'

export const dynamic = 'force-dynamic'

const MAX_PARTNER = 100

/** Cursos e infoprodutos de quem está a pedir: da VN Commerce no admin, da própria loja na conta. */
export async function GET(req: NextRequest) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  return NextResponse.json(await listDigital(editor))
}

/** Curso ou infoproduto novo. Fica em rascunho até ter conteúdo. */
export async function POST(req: NextRequest) {
  const { error, editor } = await requireEditor(req)
  if (error) return error

  const body = await req.json().catch(() => null) as Record<string, unknown> | null
  const kind = body?.kind
  if (typeof kind !== 'string' || !isDigital(kind)) return fail('Escolha se é um curso ou um infoproduto.')
  const input = readDigital(kind, body)
  const problem = digitalError(kind, input)
  if (problem) return fail(problem)
  if (input.images.some((url) => !isOwnImage(url, process.env.CLOUDINARY_CLOUD_NAME))) return fail('Carregue a capa a partir do seu aparelho.')
  if (editor.store && await prisma.product.count({ where: { storeId: editor.store.id, kind: { not: 'physical' }, deletedAt: null } }) >= MAX_PARTNER) {
    return fail(`Pode ter até ${MAX_PARTNER} cursos e infoprodutos. Fale connosco se precisar de mais.`, 409)
  }
  return NextResponse.json({ id: await createDigital(editor, kind, input) }, { status: 201 })
}
