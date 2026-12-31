/** Regras dos dados da loja. Sem dependências de servidor: o formulário usa as mesmas. */
export interface StoreDetails {
  name: string
  description: string
  phone: string
  nif: string
  address: string
  /** Só vende cursos e infoprodutos: não há nada para ir buscar */
  onlyDigital: boolean
}

export function storeDetailsError(d: StoreDetails): string {
  if (d.name.length < 3 || d.name.length > 60) return 'O nome da loja tem de ter entre 3 e 60 letras.'
  if (/vn\s*comm?erce/i.test(d.name)) return 'Escolha um nome que não se confunda com a VN Commerce.'
  if (d.description.length < 20 || d.description.length > 400) return 'Conte em 20 a 400 letras o que vende.'
  if (!/^\+?\d{9,15}$/.test(d.phone.replace(/[\s-]/g, ''))) return 'Escreva um telefone com pelo menos 9 algarismos.'
  if (!/^[0-9A-Z]{9,14}$/i.test(d.nif.replace(/\s/g, ''))) return 'O NIF tem entre 9 e 14 letras e algarismos.'
  if ((d.address || !d.onlyDigital) && (d.address.length < 8 || d.address.length > 200)) return 'Escreva a morada onde vamos buscar os produtos.'
  return ''
}

const text = (value: unknown, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '')

export function readStoreDetails(body: Record<string, unknown> | null): StoreDetails {
  return {
    name: text(body?.name).replace(/\s+/g, ' '), description: text(body?.description), phone: text(body?.phone),
    nif: text(body?.nif).replace(/\s/g, '').toUpperCase(), address: text(body?.address), onlyDigital: body?.onlyDigital === true,
  }
}
