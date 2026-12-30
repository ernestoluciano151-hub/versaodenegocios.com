/**
 * Quanto tempo dura uma sessão. Regras da loja:
 *  - ninguém fica ligado mais de 8 horas seguidas;
 *  - sem mexer em nada, a equipa sai ao fim de 4 horas e os clientes ao fim de 2.
 *
 * Sem dependências de servidor: usado também no navegador (IdleLogout).
 */
const HOUR = 60 * 60 * 1000

export const MAX_SESSION_MS = 8 * HOUR

export type SessionKind = 'admin' | 'customer'

export const IDLE_LIMIT_MS: Record<SessionKind, number> = {
  admin: 4 * HOUR,
  customer: 2 * HOUR,
}

interface TokenTimes {
  type?: unknown
  loginAt?: unknown
  /** Última vez que a pessoa usou a loja com esta sessão */
  seenAt?: unknown
  /** Quando o cookie foi emitido, em segundos */
  iat?: unknown
}

/** A sessão passou das 8 horas ou esteve parada tempo a mais? */
export function isSessionExpired(token: TokenTimes, now = Date.now()): boolean {
  if (typeof token.loginAt !== 'number') return true
  if (now - token.loginAt >= MAX_SESSION_MS) return true

  const seenAt = typeof token.seenAt === 'number'
    ? token.seenAt
    : typeof token.iat === 'number' ? token.iat * 1000 : token.loginAt
  return now - seenAt >= IDLE_LIMIT_MS[token.type === 'admin' ? 'admin' : 'customer']
}
