import { PIECE_BYTES } from '@/lib/courses/rules'

/** Mostra quanto já foi, de 0 a 100. */
type Progress = (percent: number) => void

export class UploadError extends Error {}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const LOST = 'A ligação falhou. Carregue outra vez.'

async function json(url: string, method: string, body: unknown) {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => { throw new UploadError(LOST) })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new UploadError(data?.error ?? 'Não conseguimos carregar. Tente de novo.')
  return data
}

/** Repete um pedaço quando a internet falha, com pausas cada vez maiores. */
async function insist<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try { return await send() } catch (err) {
      if (err instanceof UploadError || attempt >= 8) throw err instanceof UploadError ? err : new UploadError(LOST)
      await wait(Math.min(30_000, 1000 * 2 ** attempt))
    }
  }
}

/** Ficheiro para o nosso servidor, aos pedaços. */
export async function uploadFile(api: string, file: File, lessonId: string | null, onProgress: Progress): Promise<void> {
  const { id } = await json(`${api}/ficheiros`, 'POST', { name: file.name, size: file.size, lessonId })
  let sent = 0
  let stuck = 0
  while (sent < file.size) {
    const from = sent
    const { stored, done } = await insist(async () => {
      const res = await fetch(`${api}/ficheiros/${id}?de=${from}`, { method: 'PUT', body: file.slice(from, from + PIECE_BYTES) })
      const data = await res.json().catch(() => null)
      if (res.status >= 500 || !data) throw new Error('repetir')
      if (!res.ok) throw new UploadError(data.error ?? LOST)
      return data as { stored: number; done: boolean }
    })
    if (done) break
    stuck = stored > from ? 0 : stuck + 1
    if (stuck > 5) throw new UploadError(LOST)
    if (stuck > 0) await wait(1000)
    sent = stored
    onProgress(Math.min(99, Math.round((sent / file.size) * 100)))
  }
  onProgress(100)
}

/** Duração do vídeo, se o navegador o conseguir abrir. */
function videoSeconds(file: File): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    const url = URL.createObjectURL(file)
    const finish = (seconds: number) => { URL.revokeObjectURL(url); resolve(Number.isFinite(seconds) ? seconds : 0) }
    video.preload = 'metadata'
    video.onloadedmetadata = () => finish(video.duration)
    video.onerror = () => finish(0)
    setTimeout(() => finish(0), 10_000)
    video.src = url
  })
}

const TUS = { 'Tus-Resumable': '1.0.0' }

/** Vídeo directamente para a Cloudflare, aos pedaços, com o protocolo tus. */
export async function uploadVideo(api: string, file: File, lessonId: string, onProgress: Progress): Promise<void> {
  const { uploadUrl, videoId } = await json(`${api}/video`, 'POST', { lessonId, size: file.size, seconds: await videoSeconds(file) })
  let sent = 0
  while (sent < file.size) {
    let retry = false
    sent = await insist(async () => {
      if (retry) {
        // Depois de uma falha pergunta-se quanto chegou, para não repetir nem saltar nada
        const head = await fetch(uploadUrl, { method: 'HEAD', headers: TUS })
        const offset = Number(head.headers.get('upload-offset') ?? NaN)
        if (!head.ok || !Number.isFinite(offset)) throw new Error('repetir')
        sent = offset
        if (sent >= file.size) return sent
      }
      retry = true
      const res = await fetch(uploadUrl, {
        method: 'PATCH', headers: { ...TUS, 'Upload-Offset': String(sent), 'Content-Type': 'application/offset+octet-stream' }, body: file.slice(sent, sent + PIECE_BYTES),
      })
      if (!res.ok) throw new Error('repetir')
      return Number(res.headers.get('upload-offset') ?? sent + PIECE_BYTES)
    })
    onProgress(Math.min(99, Math.round((sent / file.size) * 100)))
  }
  await json(`${api}/video`, 'PATCH', { lessonId, videoId })
  onProgress(100)
}
