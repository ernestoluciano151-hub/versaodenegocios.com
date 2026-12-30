import NextAuth from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { sendWelcomeEmail } from '@/lib/email'
import { prisma } from '@/lib/prisma'
import { authConfig } from '@/auth.config'
import { rateLimit } from '@/lib/rate-limit'
import { verifyPassword, hashPassword } from '@/lib/password'
import { loadRolePermissions } from '@/lib/permissions.server'
import { getClientIp } from '@/lib/client-ip'
import { isSessionCurrent, passwordStamp } from '@/lib/session-guard'
import { isSessionExpired } from '@/lib/session-limits'
import { normalizeEmail } from '@/lib/registration'
import { logError } from '@/lib/logger'

async function findOrCreateCustomer(profile: { email: string; name?: string | null; image?: string | null }) {
  const email = normalizeEmail(profile.email)
  let customer = await prisma.customer.findUnique({ where: { email } })
  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        email,
        name: profile.name ?? email.split('@')[0],
        avatar: profile.image ?? null,
        active: true,
      },
    })
    try { await sendWelcomeEmail(email, { customerName: customer.name }) }
    catch (err) { logError(err, 'google:welcome-email') }
  }
  return customer
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id
        token.type = (user as { type?: string }).type ?? 'admin'
        token.role = (user as { role?: string }).role
        token.permissions = (user as { permissions?: unknown }).permissions ?? {}
        token.loginAt = Date.now()
        token.seenAt = token.loginAt
        token.pwd = (user as { pwd?: string }).pwd
      }
      // OAuth providers — always customer, and ensure we store the DB customer ID
      if (account?.provider && !['admin-credentials', 'customer-credentials'].includes(account.provider)) {
        token.type = 'customer'
        const email = normalizeEmail(user?.email ?? token.email)
        if (email) {
          const customer = await prisma.customer.findUnique({ where: { email } })
          if (customer) {
            token.id = customer.id
            token.pwd = passwordStamp(customer.password)
          }
        }
      }
      // Sessão já aberta: deixa de valer se passou do tempo, se a palavra-passe mudou
      // ou se a conta foi desactivada
      if (!user) {
        try {
          if (!(await isSessionCurrent(token))) return null
        } catch (err) {
          // Uma falha momentânea da base de dados não deve pôr toda a gente fora
          logError(err, 'auth:session-check')
          if (isSessionExpired(token)) return null
        }
        // Só as páginas e /api/auth/session passam por aqui e renovam o cookie. As
        // consultas automáticas (notificações) não contam como estar a usar a loja.
        token.seenAt = Date.now()
      }
      return token
    },
  },
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      async profile(profile) {
        if (profile.email_verified === false) throw new Error('Email do Google por confirmar')
        const customer = await findOrCreateCustomer({
          email: profile.email,
          name: profile.name,
          image: profile.picture,
        })
        return { id: customer.id, name: customer.name, email: customer.email, image: customer.avatar, type: 'customer' }
      },
    }),

    Credentials({
      id: 'admin-credentials',
      name: 'Admin',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Palavra-passe', type: 'password' },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null

        // ── Brute-force protection — IP from server request (cannot be spoofed by client) ──
        const ip = getClientIp((request as Request | undefined)?.headers) ?? 'unknown'
        const rlIp    = rateLimit(`admin-login:ip:${ip}`,                   10, 15 * 60_000)
        const rlEmail = rateLimit(`admin-login:email:${credentials.email}`,  5, 15 * 60_000)
        if (!rlIp.allowed || !rlEmail.allowed) return null

        const user = await prisma.user.findUnique({ where: { email: credentials.email as string } })
        if (!user || !user.active) return null

        // Verificação com Argon2id (suporta migração transparente de bcrypt legado)
        const { valid, needsRehash } = await verifyPassword(credentials.password as string, user.password)
        if (!valid) return null

        // Migração transparente: re-hash com Argon2id na próxima autenticação bem-sucedida
        if (needsRehash) {
          user.password = await hashPassword(credentials.password as string)
          await prisma.user.update({ where: { id: user.id }, data: { password: user.password } })
        }

        // Carregar permissões do role para incluir no JWT
        const permissions = await loadRolePermissions(user.role)

        return { id: user.id, name: user.name, email: user.email, role: user.role, image: user.avatar, type: 'admin', permissions, pwd: passwordStamp(user.password) }
      },
    }),

    Credentials({
      id: 'customer-credentials',
      name: 'Cliente',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Palavra-passe', type: 'password' },
      },
      async authorize(credentials, request) {
        if (!credentials?.email || !credentials?.password) return null

        // ── Brute-force protection — IP from server request ──
        const ip = getClientIp((request as Request | undefined)?.headers) ?? 'unknown'
        const rlIp    = rateLimit(`customer-login:ip:${ip}`,                   20, 15 * 60_000)
        const rlEmail = rateLimit(`customer-login:email:${credentials.email}`, 10, 15 * 60_000)
        if (!rlIp.allowed || !rlEmail.allowed) return null

        const customer = await prisma.customer.findUnique({ where: { email: normalizeEmail(credentials.email) } })
        if (!customer || !customer.active || !customer.password) return null

        // Verificação com Argon2id (suporta migração transparente de bcrypt legado)
        const { valid, needsRehash } = await verifyPassword(credentials.password as string, customer.password)
        if (!valid) return null

        // Migração transparente: re-hash com Argon2id na próxima autenticação bem-sucedida
        if (needsRehash) {
          customer.password = await hashPassword(credentials.password as string)
          await prisma.customer.update({ where: { id: customer.id }, data: { password: customer.password } })
        }

        return { id: customer.id, name: customer.name, email: customer.email, image: customer.avatar, type: 'customer', pwd: passwordStamp(customer.password) }
      },
    }),
  ],
})
