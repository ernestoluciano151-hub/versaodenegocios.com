import { NextRequest, NextResponse } from 'next/server'
import { validAccess } from '@/lib/courses/access'
import { requireCustomer } from '@/lib/customer-auth'
import { prisma } from '@/lib/prisma'
import { rateLimit } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Guarda onde a pessoa vai numa aula: `{ lessonId, seconds?, done? }`. */
export async function POST(req: NextRequest) {
  const { error, customer } = await requireCustomer(req)
  if (error || !customer) return error
  if (!rateLimit(`course-progress:${customer.id}`, 60).allowed) return NextResponse.json({ error: 'Espere um pouco.' }, { status: 429 })

  const body = await req.json().catch(() => null) as { lessonId?: unknown; seconds?: unknown; done?: unknown } | null
  const lessonId = String(body?.lessonId)
  const lesson = await prisma.courseLesson.count({ where: { id: lessonId, module: { product: { accesses: { some: { customerId: customer.id, ...validAccess() } } } } } })
  if (lesson === 0) return NextResponse.json({ error: 'Não encontrámos esta aula na sua área de membros.' }, { status: 404 })

  const seconds = Number(body?.seconds)
  const data = {
    ...(Number.isFinite(seconds) && seconds >= 0 ? { seconds: Math.min(Math.floor(seconds), 86_400) } : {}),
    ...(typeof body?.done === 'boolean' ? { done: body.done } : {}),
  }
  const key = { customerId: customer.id, lessonId }
  await prisma.lessonProgress.createMany({ data: [key], skipDuplicates: true })
  await prisma.lessonProgress.updateMany({ where: key, data: { ...data, updatedAt: new Date() } })
  return NextResponse.json({ ok: true })
}
