import type { NextAuthConfig } from 'next-auth'
import { MAX_SESSION_MS } from '@/lib/session-limits'

const isProd = process.env.NODE_ENV === 'production'

export const authConfig: NextAuthConfig = {
  secret: process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: 'jwt',
    // Tempo máximo. O fecho por inactividade está em lib/session-limits.ts
    maxAge: MAX_SESSION_MS / 1000,
  },
  // ── Cookie hardening ──────────────────────────────────────────────────────
  cookies: {
    sessionToken: {
      name: isProd ? '__Secure-authjs.session-token' : 'authjs.session-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',   // lax needed for OAuth redirects; strict breaks Google login
        path: '/',
        secure: isProd,
      },
    },
    csrfToken: {
      name: isProd ? '__Host-authjs.csrf-token' : 'authjs.csrf-token',
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: isProd,
      },
    },
  },
  pages: { signIn: '/conta/login' },
  providers: [],
  callbacks: {
    async jwt({ token, user, account }) {
      if (user) {
        token.id = user.id
        token.type = (user as { type?: string }).type ?? 'admin'
        token.role = (user as { role?: string }).role
        token.permissions = (user as { permissions?: unknown }).permissions ?? {}
        token.loginAt = Date.now()
      }
      // OAuth providers (Google, Microsoft, Apple) are always customers
      if (account?.provider && account.provider !== 'admin-credentials' && account.provider !== 'customer-credentials') {
        token.type = 'customer'
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        const u = session.user as { id?: string; role?: string; type?: string; permissions?: unknown }
        u.id = token.id as string
        u.type = token.type as string
        u.role = token.role as string
        u.permissions = token.permissions
      }
      // Hora a que a sessão acaba de qualquer maneira (para o aviso no navegador)
      if (typeof token.loginAt === 'number') {
        (session as { endsAt?: number }).endsAt = token.loginAt + MAX_SESSION_MS
      }
      return session
    },
    async redirect({ url, baseUrl }) {
      // Only allow redirects to the same origin — prevent open redirect attacks
      if (url.startsWith('/')) return `${baseUrl}${url}`
      if (url.startsWith(baseUrl)) return url
      return `${baseUrl}/conta`
    },
    authorized({ auth, request: { nextUrl } }) {
      const { pathname } = nextUrl
      const token = auth
      const type = (token?.user as { type?: string } | null)?.type

      // ── Admin routes ──────────────────────────────────────────────────────
      if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
        if (!token || type !== 'admin') {
          const loginUrl = new URL('/admin/login', nextUrl)
          loginUrl.searchParams.set('callbackUrl', pathname)
          return Response.redirect(loginUrl)
        }
      }

      // ── Customer routes ───────────────────────────────────────────────────
      if (
        pathname.startsWith('/conta') &&
        !pathname.startsWith('/conta/login') &&
        !pathname.startsWith('/conta/registar') &&
        !pathname.startsWith('/conta/confirmar') &&
        !pathname.startsWith('/conta/recuperar-password') &&
        !pathname.startsWith('/conta/redefinir-password')
      ) {
        if (!token || type !== 'customer') {
          const loginUrl = new URL('/conta/login', nextUrl)
          loginUrl.searchParams.set('callbackUrl', pathname)
          return Response.redirect(loginUrl)
        }
      }

      return true
    },
  },
}
