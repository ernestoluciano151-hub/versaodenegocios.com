import { encode, decode } from 'next-auth/jwt'

/**
 * Pedido de criação de conta. Viaja cifrado dentro do link enviado por email e
 * nada fica na base de dados até a pessoa abrir o link: só quem lê esse email
 * consegue criar a conta e escolher a palavra-passe.
 */
export interface Registration {
  name: string
  email: string
  phone: string | null
  next: string
}

export const REGISTRATION_HOURS = 24
const SALT = 'vn-criar-conta'

function getSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) throw new Error('AUTH_SECRET não definido')
  return secret
}

export function normalizeEmail(email: unknown): string {
  return typeof email === 'string' ? email.trim().toLowerCase() : ''
}

export function createRegistrationToken(data: Registration): Promise<string> {
  return encode({ token: { ...data }, secret: getSecret(), salt: SALT, maxAge: REGISTRATION_HOURS * 60 * 60 })
}

/** Devolve null se o link estiver estragado ou fora do prazo. */
export async function readRegistrationToken(token: unknown): Promise<Registration | null> {
  if (typeof token !== 'string' || !token) return null
  try {
    const data = await decode({ token, secret: getSecret(), salt: SALT })
    if (!data?.email || !data.name) return null
    return {
      name: String(data.name),
      email: String(data.email),
      phone: data.phone ? String(data.phone) : null,
      next: String(data.next ?? '/conta'),
    }
  } catch {
    return null
  }
}
