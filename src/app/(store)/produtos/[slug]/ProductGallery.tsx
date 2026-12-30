'use client'

import { useState, useEffect, useCallback } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, ImageOff } from 'lucide-react'

interface ProductGalleryProps {
  images: string[]
  name: string
}

export function ProductGallery({ images, name }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0)
  const [touchStart, setTouchStart] = useState<number | null>(null)
  const [touchEnd, setTouchEnd] = useState<number | null>(null)

  const validImages = images.filter(Boolean)
  const total = validImages.length

  const prev = useCallback(() => {
    setActiveIndex((i) => (i === 0 ? total - 1 : i - 1))
  }, [total])

  const next = useCallback(() => {
    setActiveIndex((i) => (i === total - 1 ? 0 : i + 1))
  }, [total])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Não mudar a fotografia enquanto se escreve uma avaliação
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') prev()
      if (e.key === 'ArrowRight') next()
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [prev, next])

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX)
    setTouchEnd(null)
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const handleTouchEnd = () => {
    if (touchStart === null || touchEnd === null) return
    const diff = touchStart - touchEnd
    if (Math.abs(diff) > 50) {
      if (diff > 0) next()
      else prev()
    }
    setTouchStart(null)
    setTouchEnd(null)
  }

  if (total === 0) {
    return (
      <div className="vn-card aspect-square flex flex-col items-center justify-center gap-2 text-vn-muted">
        <ImageOff className="w-12 h-12" aria-hidden />
        <p className="text-sm">Sem fotografia</p>
      </div>
    )
  }

  const arrow =
    'absolute top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/90 border border-gray-200 text-gray-800 hover:text-orange-600 flex items-center justify-center'

  return (
    <div>
      {/* Fundo sempre claro: as fotografias dos produtos têm fundo branco */}
      <div
        className="group relative aspect-square rounded-3xl bg-white border border-vn-border overflow-hidden"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <Image
          key={activeIndex}
          src={validImages[activeIndex]}
          alt={total > 1 ? `${name}, fotografia ${activeIndex + 1} de ${total}` : name}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          className="object-contain p-5 sm:p-8 transition-transform duration-300 md:group-hover:scale-110"
          priority={activeIndex === 0}
        />

        {total > 1 && (
          <>
            <button type="button" onClick={prev} className={`${arrow} left-3`} aria-label="Fotografia anterior">
              <ChevronLeft className="w-5 h-5" aria-hidden />
            </button>
            <button type="button" onClick={next} className={`${arrow} right-3`} aria-label="Fotografia seguinte">
              <ChevronRight className="w-5 h-5" aria-hidden />
            </button>
          </>
        )}
      </div>

      {total > 1 && (
        <div className="flex gap-2.5 mt-3 p-1 -mx-1 overflow-x-auto [scrollbar-width:none]">
          {validImages.map((img, i) => (
            <button
              key={img}
              type="button"
              onClick={() => setActiveIndex(i)}
              className={`relative w-16 h-16 sm:w-20 sm:h-20 flex-shrink-0 rounded-2xl bg-white overflow-hidden border-2 ${
                i === activeIndex ? 'border-orange-500' : 'border-vn-border hover:border-orange-300'
              }`}
              aria-label={`Ver fotografia ${i + 1}`}
              aria-current={i === activeIndex}
            >
              <Image src={img} alt="" fill sizes="80px" className="object-contain p-1.5" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
