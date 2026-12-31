import type { VideoState } from '@prisma/client'
import { logError } from '@/lib/logger'

/**
 * Vídeos na Cloudflare Stream. O ficheiro vai directamente do computador do
 * autor para a Cloudflare e só se vê com uma autorização que passamos a quem
 * comprou. Precisa de CLOUDFLARE_STREAM_ACCOUNT_ID e CLOUDFLARE_STREAM_TOKEN.
 */
const API = process.env.CLOUDFLARE_API_URL ?? 'https://api.cloudflare.com/client/v4'
const account = () => process.env.CLOUDFLARE_STREAM_ACCOUNT_ID ?? ''
const key = () => process.env.CLOUDFLARE_STREAM_TOKEN ?? ''

export const streamReady = () => !!account() && !!key()

export class StreamError extends Error {}

async function call(path: string, init: RequestInit = {}): Promise<Response> {
  if (!streamReady()) throw new StreamError('Os vídeos ainda não estão ligados.')
  return fetch(`${API}/accounts/${encodeURIComponent(account())}/stream${path}`, {
    ...init, cache: 'no-store', signal: AbortSignal.timeout(20_000), headers: { ...init.headers, Authorization: `Bearer ${key()}` },
  })
}

const base64 = (value: string) => Buffer.from(value).toString('base64')

/** Endereço, de uso único, para onde o navegador envia o vídeo. */
export async function createVideoUpload(video: { size: number; name: string; maxSeconds: number }): Promise<{ uploadUrl: string; videoId: string }> {
  const res = await call('?direct_user=true', {
    method: 'POST',
    headers: {
      'Tus-Resumable': '1.0.0',
      'Upload-Length': String(video.size),
      'Upload-Metadata': [
        `name ${base64(video.name)}`, `maxDurationSeconds ${base64(String(video.maxSeconds))}`,
        `expiry ${base64(new Date(Date.now() + 24 * 3600_000).toISOString())}`, 'requiresignedurls',
      ].join(','),
    },
  })
  const uploadUrl = res.headers.get('location')
  const videoId = res.headers.get('stream-media-id')
  if (!res.ok || !uploadUrl || !videoId) {
    logError(new Error(`Cloudflare Stream recusou o vídeo (${res.status})`), 'courses:video-create')
    throw new StreamError([413, 429].includes(res.status) ? 'Já não há espaço para mais vídeos. Fale connosco.' : 'Não conseguimos preparar o vídeo. Tente de novo.')
  }
  return { uploadUrl, videoId }
}

const STATES: Record<string, VideoState> = { pendingupload: 'uploading', downloading: 'processing', queued: 'processing', inprogress: 'processing', ready: 'ready', error: 'error' }

export interface VideoInfo { state: VideoState; duration: number; host: string | null }

/** Como está o vídeo na Cloudflare. Null se não se conseguiu saber. */
export async function videoInfo(videoId: string): Promise<VideoInfo | null> {
  try {
    const res = await call(`/${encodeURIComponent(videoId)}`)
    if (res.status === 404) return { state: 'error', duration: 0, host: null }
    if (!res.ok) throw new Error(`Cloudflare Stream respondeu ${res.status}`)
    const { result } = await res.json() as { result: { readyToStream?: boolean; duration?: number; status?: { state?: string }; playback?: { hls?: string } } }
    const host = result.playback?.hls ? new URL(result.playback.hls).host : ''
    return {
      state: result.readyToStream ? 'ready' : STATES[result.status?.state ?? ''] ?? 'processing',
      duration: Math.max(0, Math.round(result.duration ?? 0)),
      host: /^customer-[a-z0-9]+\.cloudflarestream\.com$/.test(host) ? host : null,
    }
  } catch (err) {
    logError(err, 'courses:video-info')
    return null
  }
}

const HOUR = 3600_000
const passes = new Map<string, { token: string; until: number }>()

/** Autorização para ver um vídeo. Dura até 6 horas e reaproveita-se, para não pedir uma por visita. */
export async function videoPass(videoId: string): Promise<string | null> {
  const known = passes.get(videoId)
  if (known && known.until - Date.now() > 4 * HOUR) return known.token
  try {
    const until = Date.now() + 6 * HOUR
    const res = await call(`/${encodeURIComponent(videoId)}/token`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ exp: Math.floor(until / 1000), downloadable: false }),
    })
    const token = res.ok ? ((await res.json()) as { result?: { token?: string } }).result?.token : ''
    if (!token) throw new Error(`Cloudflare Stream não deu autorização (${res.status})`)
    if (passes.size > 2000) passes.clear()
    passes.set(videoId, { token, until })
    return token
  } catch (err) {
    logError(err, 'courses:video-pass')
    return null
  }
}

/** Apaga o vídeo para deixar de ocupar espaço pago. Uma falha não estraga o resto. */
export async function deleteVideo(videoId: string): Promise<void> {
  try {
    const res = await call(`/${encodeURIComponent(videoId)}`, { method: 'DELETE' })
    if (!res.ok && res.status !== 404) throw new Error(`Cloudflare Stream respondeu ${res.status}`)
  } catch (err) { logError(err, 'courses:video-delete') }
}
