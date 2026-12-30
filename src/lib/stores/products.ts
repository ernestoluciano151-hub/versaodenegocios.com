/** Regras dos produtos das lojas parceiras. Sem dependências de servidor. */
export const CONDITIONS = ['Novo', 'Como Novo', 'Bom Estado', 'Recondicionado', 'Para Peças'] as const
export const MAX_IMAGES = 6
const MAX_PRICE = 500_000_000

/** O que o cliente vê. Mudar um destes campos volta a pedir revisão. */
export interface ProductContent {
  name: string
  brand: string
  description: string
  categoryId: string
  condition: string
  warranty: string
  images: string[]
}

/** O que o lojista muda sozinho, sem esperar por ninguém. */
export interface ProductSelling {
  price: number
  salePrice: number | null
  purchasePrice: number | null
  stock: number
}

export type StoreProductInput = ProductContent & ProductSelling

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const number = (value: unknown) => (typeof value === 'number' ? value : NaN)
const optional = (value: unknown) => (value === null || value === undefined ? null : number(value))

export function readProduct(body: Record<string, unknown> | null): StoreProductInput {
  return {
    name: text(body?.name).replace(/\s+/g, ' '), brand: text(body?.brand), description: text(body?.description),
    categoryId: text(body?.categoryId), condition: text(body?.condition), warranty: text(body?.warranty),
    images: Array.isArray(body?.images) ? body.images.filter((i): i is string => typeof i === 'string') : [],
    price: number(body?.price), salePrice: optional(body?.salePrice), purchasePrice: optional(body?.purchasePrice), stock: number(body?.stock),
  }
}

export function sellingError(p: ProductSelling): string {
  const money = (value: number) => Number.isFinite(value) && value > 0 && value <= MAX_PRICE
  if (!money(p.price)) return 'Escreva o preço de venda.'
  if (p.salePrice !== null && (!money(p.salePrice) || p.salePrice >= p.price)) return 'O preço de promoção tem de ser mais baixo que o preço normal.'
  if (p.purchasePrice !== null && !money(p.purchasePrice)) return 'O preço de custo tem de ser maior que zero.'
  if (!Number.isInteger(p.stock) || p.stock < 0 || p.stock > 100_000) return 'O stock tem de ser um número inteiro, 0 ou mais.'
  return ''
}

/** Só fotografias carregadas na nossa conta: um endereço de fora podia mudar depois da revisão. */
export const isOwnImage = (url: string, cloud?: string) => url.startsWith(`https://res.cloudinary.com/${cloud ? `${cloud}/` : ''}`)

export function productError(p: StoreProductInput, cloud?: string): string {
  if (p.name.length < 3 || p.name.length > 150) return 'O nome do produto tem de ter entre 3 e 150 letras.'
  if (!p.brand || p.brand.length > 60) return 'Escreva a marca. Se não tiver, escreva "Sem marca".'
  if (p.description.length < 20 || p.description.length > 5000) return 'Descreva o produto em pelo menos 20 letras.'
  if (!p.categoryId) return 'Escolha a categoria.'
  if (!(CONDITIONS as readonly string[]).includes(p.condition)) return 'Escolha o estado do produto.'
  if (p.warranty.length > 60) return 'A garantia tem de caber em 60 letras.'
  if (p.images.length === 0) return 'Ponha pelo menos uma fotografia.'
  if (p.images.length > MAX_IMAGES) return `Pode pôr até ${MAX_IMAGES} fotografias.`
  if (p.images.some((url) => !isOwnImage(url, cloud))) return 'Carregue as fotografias a partir do seu aparelho.'
  return sellingError(p)
}

export const CONTENT_FIELDS = ['name', 'brand', 'description', 'categoryId', 'condition', 'warranty', 'images'] as const satisfies readonly (keyof ProductContent)[]

/** Mudou alguma coisa que tenha de ser revista? */
export const contentChanged = (before: ProductContent, after: ProductContent) =>
  CONTENT_FIELDS.some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))
