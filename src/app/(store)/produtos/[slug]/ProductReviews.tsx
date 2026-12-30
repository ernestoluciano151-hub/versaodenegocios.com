'use client'
import { useState, useEffect } from 'react'
import { Star, Send, Loader2 } from 'lucide-react'

interface Review {
  id: string
  rating: number
  title: string | null
  body: string
  createdAt: string
  guestName: string | null
  customer: { name: string } | null
}

function Stars({ rating, interactive = false, onChange }: { rating: number; interactive?: boolean; onChange?: (r: number) => void }) {
  const [hovered, setHovered] = useState(0)
  return (
    <div className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <button
          key={s}
          type="button"
          tabIndex={interactive ? 0 : -1}
          aria-label={interactive ? `${s} de 5 estrelas` : undefined}
          aria-hidden={!interactive}
          onClick={() => interactive && onChange?.(s)}
          onMouseEnter={() => interactive && setHovered(s)}
          onMouseLeave={() => interactive && setHovered(0)}
          className={interactive ? 'cursor-pointer' : 'cursor-default pointer-events-none'}
        >
          <Star
            className={`w-5 h-5 transition-colors ${
              s <= (hovered || rating) ? 'text-amber-500 fill-amber-500' : 'text-vn-border fill-vn-border'
            }`}
          />
        </button>
      ))}
    </div>
  )
}

export function ProductReviews({ slug }: { slug: string }) {
  const [reviews, setReviews] = useState<Review[]>([])
  const [average, setAverage] = useState(0)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [rating, setRating] = useState(0)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [guestName, setGuestName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/produtos/${slug}/reviews`)
      .then(r => (r.ok ? r.json() : Promise.reject()))
      .then(d => { setReviews(d.reviews); setAverage(d.average); setTotal(d.total) })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [slug])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (rating === 0) { setError('Escolha de 1 a 5 estrelas.'); return }
    setSubmitting(true)
    setError('')
    const res = await fetch(`/api/produtos/${slug}/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating, title, body, guestName }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error); setSubmitting(false); return }
    setSuccess(data.message)
    setShowForm(false)
    setRating(0); setTitle(''); setBody(''); setGuestName('')
    setSubmitting(false)
  }

  return (
    <section className="mt-14">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h2 className="vn-title">Avaliações</h2>
          {total > 0 && (
            <div className="flex items-center gap-2 mt-1">
              <Stars rating={Math.round(average)} />
              <span className="text-sm text-vn-muted">{average.toFixed(1)} · {total === 1 ? '1 avaliação' : `${total} avaliações`}</span>
            </div>
          )}
        </div>
        {!showForm && (
          <button
            onClick={() => setShowForm(true)}
            className="vn-btn-soft"
          >
            Escrever avaliação
          </button>
        )}
      </div>

      {success && (
        <div className="bg-emerald-500/10 border border-emerald-500/40 text-emerald-700 dark:text-emerald-300 rounded-2xl p-4 text-sm mb-6">{success}</div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="vn-card p-5 sm:p-6 mb-8 space-y-4">
          <h3 className="font-semibold text-vn-text">A sua avaliação</h3>
          <div>
            <p className="text-sm text-vn-muted mb-2">Quantas estrelas dá?</p>
            <Stars rating={rating} interactive onChange={setRating} />
          </div>
          <div>
            <input
              className="vn-input"
              placeholder="Nome (opcional)"
              aria-label="Nome"
              value={guestName}
              onChange={e => setGuestName(e.target.value)}
            />
          </div>
          <div>
            <input
              className="vn-input"
              placeholder="Título (opcional)"
              aria-label="Título"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />
          </div>
          <div>
            <textarea
              className="vn-input resize-none"
              placeholder="O que achou do produto?"
              aria-label="A sua opinião"
              rows={4}
              value={body}
              onChange={e => setBody(e.target.value)}
              required
            />
          </div>
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="vn-btn"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              Enviar
            </button>
            <button type="button" onClick={() => setShowForm(false)} className="vn-btn-soft">
              Cancelar
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <div key={i} className="skeleton h-20 rounded-3xl" />)}
        </div>
      ) : reviews.length === 0 ? (
        <div className="vn-card text-center px-6 py-10 text-vn-muted">
          <Star className="w-10 h-10 mx-auto mb-2" aria-hidden />
          <p>Ainda ninguém avaliou este produto. Já o comprou? Conte como correu.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="vn-card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Stars rating={r.rating} />
                  {r.title && <p className="font-medium text-vn-text mt-1">{r.title}</p>}
                </div>
                <div className="text-right text-xs text-vn-muted flex-shrink-0">
                  <p>{r.customer?.name ?? r.guestName ?? 'Anónimo'}</p>
                  <p>{new Date(r.createdAt).toLocaleDateString('pt-PT')}</p>
                </div>
              </div>
              <p className="text-sm text-vn-muted mt-2 leading-relaxed">{r.body}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
