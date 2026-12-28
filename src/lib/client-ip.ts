/**
 * Endereço IP real do visitante, para limitar tentativas e para estatísticas.
 *
 * - No servidor próprio, a loja só é acessível pelo túnel da Cloudflare, que
 *   escreve sempre `cf-connecting-ip` e substitui o que o visitante enviar.
 *   O primeiro valor de `x-forwarded-for` não serve: a Cloudflare acrescenta o IP
 *   real no fim da lista e mantém no início o que o visitante lá puser.
 * - Na Vercel é ao contrário: a plataforma reescreve `x-forwarded-for`, e
 *   `cf-connecting-ip` pode ser inventado pelo visitante.
 */
export function getClientIp(headers: Headers | null | undefined): string | null {
  const forwarded = headers?.get('x-forwarded-for')?.split(',')[0]?.trim() || null
  if (process.env.VERCEL) return forwarded
  return headers?.get('cf-connecting-ip')?.trim() || forwarded
}
