import { NextRequest, NextResponse } from 'next/server'
import { changeContent, digitalDetail, fail, notFound, noteContentChange, requireEditor } from '@/lib/courses/editor'

export const dynamic = 'force-dynamic'

/** Módulos e aulas: criar, mudar, mover e apagar. Ver changeContent. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  const current = await digitalDetail(editor, (await params).id)
  if (!current) return notFound()
  const problem = await changeContent(editor, current, await req.json().catch(() => null))
  if (problem) return fail(problem)
  await noteContentChange(editor, current)
  return NextResponse.json({ ok: true })
}
