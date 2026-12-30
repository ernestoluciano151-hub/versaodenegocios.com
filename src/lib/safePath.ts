/** Só aceita caminhos da própria loja, para o endereço de regresso não levar a outro site. */
export function safePath(url: string | null) {
  return url && /^\/(?![\/\\])/.test(url) ? url : '/conta'
}
