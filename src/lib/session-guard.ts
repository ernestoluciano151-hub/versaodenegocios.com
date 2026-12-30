import { createHmac } from 'crypto'
import { prisma } from '@/lib/prisma'
import { isSessionExpired } from '@/lib/session-limits'

/**
 * Marca da palavra-passe com que a sessão foi aberta. Vai dentro do cookie de
 * sessão (cifrado): quando a palavra-passe muda, a marca deixa de bater certo
 * e todas as sessões antigas dessa conta deixam de valer.
 */
export function passwordStamp(passwordHash: string | null | undefined): string {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET ?? ''
  return createHmac('sha256', secret).update(`sessao:${passwordHash ?? ''}`).digest('base64url').slice(0, 22)
}

interface TokenLike {
  id?: unknown
  sub?: unknown
  type?: unknown
  pwd?: unknown
  loginAt?: unknown
  seenAt?: unknown
  iat?: unknown
}

/** A sessão ainda está dentro do tempo, a conta existe, está activa e tem a mesma palavra-passe de quando a sessão foi aberta? */
export async function isSessionCurrent(token: TokenLike): Promise<boolean> {
  const id = (token.id ?? token.sub) as string | undefined
  if (!id || typeof token.pwd !== 'string' || isSessionExpired(token)) return false

  const select = { password: true, active: true } as const
  const account = token.type === 'admin'
    ? await prisma.user.findUnique({ where: { id }, select })
    : await prisma.customer.findUnique({ where: { id }, select })

  return !!account?.active && passwordStamp(account.password) === token.pwd
}
