'use client'

import { useState } from 'react'
import { CircleCheck, Loader2 } from 'lucide-react'

export function ContactForm() {
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' })
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/contacto', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error ?? 'Erro ao enviar mensagem.')
      }
      setSuccess(true)
      setForm({ name: '', email: '', subject: '', message: '' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {success ? (
        <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
          <CircleCheck className="w-12 h-12 text-green-700 dark:text-green-300" />
          <p className="font-semibold text-vn-text">Recebemos a sua mensagem.</p>
          <p className="text-sm text-vn-muted">Vamos responder para o email que indicou.</p>
          <button onClick={() => setSuccess(false)} className="text-sm text-vn-accent hover:underline mt-2">
            Enviar outra mensagem
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="c-name" className="block text-sm font-semibold text-vn-text mb-1.5">Nome</label>
            <input
                    id="c-name"
              type="text"
              required
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              className="vn-input w-full"
              placeholder="O seu nome"
            />
          </div>
          <div>
            <label htmlFor="c-email" className="block text-sm font-semibold text-vn-text mb-1.5">Email</label>
            <input
                    id="c-email"
              type="email"
              required
              value={form.email}
              onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
              className="vn-input w-full"
              placeholder="email@exemplo.com"
            />
          </div>
          <div>
            <label htmlFor="c-subject" className="block text-sm font-semibold text-vn-text mb-1.5">Assunto</label>
            <input
                    id="c-subject"
              type="text"
              value={form.subject}
              onChange={e => setForm(f => ({ ...f, subject: e.target.value }))}
              className="vn-input w-full"
              placeholder="Como podemos ajudar?"
            />
          </div>
          <div>
            <label htmlFor="c-message" className="block text-sm font-semibold text-vn-text mb-1.5">Mensagem</label>
            <textarea
                    id="c-message"
              rows={4}
              required
              value={form.message}
              onChange={e => setForm(f => ({ ...f, message: e.target.value }))}
              className="vn-input w-full"
              placeholder=""
            />
          </div>
          {error && <p className="text-sm text-red-700 dark:text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="vn-btn w-full"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Enviar mensagem
          </button>
        </form>
      )}
    </>
  )
}
