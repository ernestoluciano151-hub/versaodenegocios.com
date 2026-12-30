import { NextRequest, NextResponse } from 'next/server'
import { logError } from '@/lib/logger'
import { rateLimit } from '@/lib/rate-limit'
import { requireStore } from '@/lib/stores'
import { uploadImage } from '@/lib/upload/cloudinary'

export const dynamic = 'force-dynamic'

const TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Fotografias dos produtos e logótipo da loja. */
export async function POST(req: NextRequest) {
  const { error, store } = await requireStore(req)
  if (error) return error
  if (!rateLimit(`store-upload:${store.id}`, 40, 10 * 60_000).allowed) {
    return NextResponse.json({ error: 'Carregou muitas fotografias seguidas. Espere uns minutos.' }, { status: 429 })
  }

  const file = (await req.formData().catch(() => null))?.get('file')
  if (!(file instanceof File)) return NextResponse.json({ error: 'Escolha uma fotografia.' }, { status: 400 })
  if (!TYPES.includes(file.type)) return NextResponse.json({ error: 'Use uma fotografia JPG, PNG ou WEBP.' }, { status: 400 })
  if (file.size > 5 * 1024 * 1024) return NextResponse.json({ error: 'A fotografia é muito pesada. O máximo é 5 MB.' }, { status: 400 })
  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString('base64')
    const { url } = await uploadImage(`data:${file.type};base64,${base64}`, `vn-commerce/lojas/${store.slug}`)
    return NextResponse.json({ url })
  } catch (err) {
    logError(err, 'store:upload')
    return NextResponse.json({ error: 'Não conseguimos carregar a fotografia. Tente de novo.' }, { status: 500 })
  }
}
