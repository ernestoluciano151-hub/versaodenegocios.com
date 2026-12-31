import { NextRequest, NextResponse } from 'next/server'
import { fail, requireEditor } from '@/lib/courses/editor'
import { logError } from '@/lib/logger'
import { rateLimit } from '@/lib/rate-limit'
import { uploadImage } from '@/lib/upload/cloudinary'

export const dynamic = 'force-dynamic'

/** Imagem de capa. */
export async function POST(req: NextRequest) {
  const { error, editor } = await requireEditor(req)
  if (error) return error
  if (!rateLimit(`course-cover:${editor.store?.id ?? editor.actor.userId}`, 30, 10 * 60_000).allowed) return fail('Carregou muitas imagens seguidas. Espere uns minutos.', 429)

  const file = (await req.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) return fail('Escolha uma imagem.')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return fail('Use uma imagem JPG, PNG ou WEBP.')
  if (file.size > 5 * 1024 * 1024) return fail('A imagem é muito pesada. O máximo é 5 MB.')
  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64')
    const { url } = await uploadImage(`data:${file.type};base64,${base64}`, 'vn-commerce/cursos')
    return NextResponse.json({ url })
  } catch (err) {
    logError(err, 'courses:cover')
    return fail('Não conseguimos carregar a imagem. Tente de novo.', 500)
  }
}
