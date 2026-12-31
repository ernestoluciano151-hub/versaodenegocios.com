'use client'

import { useEffect, useRef, useState } from 'react'
import { useProgress } from './ClassroomProgress'

interface Player {
  currentTime: number
  duration: number
  paused: boolean
  addEventListener: (event: string, handler: () => void) => void
}
declare global { interface Window { Stream?: (iframe: HTMLIFrameElement) => Player } }

const SDK = 'https://embed.cloudflarestream.com/embed/sdk.latest.js'
const SAVE_EVERY = 20_000

function loadSdk(): Promise<void> {
  if (window.Stream) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.querySelector<HTMLScriptElement>(`script[src="${SDK}"]`) ?? document.head.appendChild(Object.assign(document.createElement('script'), { src: SDK }))
    script.addEventListener('load', () => resolve())
    script.addEventListener('error', () => reject(new Error('sdk')))
  })
}

export async function saveProgress(body: { lessonId: string; seconds?: number; done?: boolean }): Promise<boolean> {
  try {
    return (await fetch('/api/membros/progresso', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })).ok
  } catch { return false }
}

/** Leitor da Cloudflare. Com `track` guarda onde a pessoa vai e marca a aula como vista. */
export function VideoPlayer({ src, title, lessonId, start, track }: { src: string; title: string; lessonId: string; start: number; track: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const { mark } = useProgress()
  // O endereço muda a cada visita por causa da autorização: fica o primeiro, para o vídeo não recomeçar
  const [first] = useState(`${src}?primaryColor=%23fe6801&preload=metadata${start > 0 ? `&startTime=${start}s` : ''}`)

  useEffect(() => {
    let live = true
    let player: Player | null = null
    let done = false
    let savedAt = Date.now()
    const save = () => {
      if (!player || !track || !(player.currentTime > 0)) return
      savedAt = Date.now()
      void saveProgress({ lessonId, seconds: Math.floor(player.currentTime) })
    }
    const finish = async () => {
      if (done || !track) return
      done = true
      if (await saveProgress({ lessonId, done: true, seconds: 0 })) mark(lessonId, true); else done = false
    }
    loadSdk().then(() => {
      if (!live || !frame.current || !window.Stream) return
      player = window.Stream(frame.current)
      player.addEventListener('timeupdate', () => {
        if (!player || Date.now() - savedAt < SAVE_EVERY) return
        if (!done) save()
        savedAt = Date.now()
        // Quem está a ver um vídeo não mexe no rato: conta como estar cá (ver IdleLogout)
        window.dispatchEvent(new Event('pointermove'))
        if (player.duration > 0 && player.currentTime / player.duration > 0.95) void finish()
      })
      player.addEventListener('pause', () => { if (!done) save() })
      player.addEventListener('ended', () => void finish())
    }).catch(() => { /* sem o SDK o vídeo vê-se na mesma, só não guarda o ponto */ })
    return () => { live = false; if (!done) save() }
  }, [lessonId, track, mark])

  return (
    <iframe ref={frame} src={first} title={title} className="block w-full aspect-video rounded-3xl bg-black border-0" allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture;" allowFullScreen />
  )
}
