import { auth } from '@/lib/auth'

/**
 * Porta de entrada de /admin e /conta. Usa a configuração completa (com acesso
 * à base de dados) para recusar sessões abertas com uma palavra-passe antiga.
 * As regras de quem entra onde estão em auth.config.ts → authorized().
 */
export default auth

export const config = {
  matcher: ['/admin/:path*', '/conta/:path*'],
}
