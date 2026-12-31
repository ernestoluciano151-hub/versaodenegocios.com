/** Regras dos cursos e infoprodutos. Sem dependências de servidor: o formulário usa as mesmas. */
import { sellingError } from '@/lib/stores/products'

export type DigitalKind = 'course' | 'download'

/** Categoria escondida onde ficam todos: os produtos da loja têm sempre uma. */
export const DIGITAL_CATEGORY = 'digital'

export const SECTION = {
  course: { path: '/cursos', title: 'Cursos', one: 'curso', item: 'Curso' },
  download: { path: '/infoprodutos', title: 'Infoprodutos', one: 'infoproduto', item: 'Infoproduto' },
} as const satisfies Record<DigitalKind, { path: string; title: string; one: string; item: string }>

export const isDigital = (kind: string | null | undefined): kind is DigitalKind => kind === 'course' || kind === 'download'

/** Página pública de um produto, seja de que tipo for. */
export const productHref = (kind: string | null | undefined, slug: string) => `${isDigital(kind) ? SECTION[kind].path : '/produtos'}/${slug}`

export const TOPICS = ['Negócios', 'Marketing e vendas', 'Finanças', 'Tecnologia', 'Design e vídeo', 'Línguas', 'Desenvolvimento pessoal', 'Saúde e bem-estar', 'Cozinha', 'Artes e ofícios', 'Outros'] as const
export const LEVELS = ['Iniciante', 'Intermédio', 'Avançado'] as const
export const ACCESS_CHOICES: { days: number | null; label: string }[] = [
  { days: null, label: 'Para sempre' }, { days: 30, label: '1 mês' }, { days: 90, label: '3 meses' },
  { days: 180, label: '6 meses' }, { days: 365, label: '1 ano' }, { days: 730, label: '2 anos' },
]
export const accessLabel = (days: number | null) => ACCESS_CHOICES.find((c) => c.days === days)?.label ?? `${days} dias`

export const MAX_OUTCOMES = 10
export const MAX_MODULES = 60
export const MAX_LESSONS = 300
export const MAX_FILES = 100
export const MAX_FILE_BYTES = 500 * 1024 * 1024
/** Os ficheiros vão aos bocados: a internet falha e assim só se repete um pedaço. */
export const PIECE_BYTES = 5 * 1024 * 1024
/** O que cada loja parceira pode guardar. O espaço dos vídeos é pago por nós. */
export const PARTNER_BYTES = 5 * 1024 ** 3
export const PARTNER_VIDEO_SECONDS = 600 * 60
export const MAX_VIDEO_SECONDS = 4 * 3600

export const FILE_TYPES = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'epub', 'zip', 'mp3', 'png', 'jpg', 'jpeg', 'txt', 'csv'] as const
export const extensionOf = (name: string) => name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ''

/** O que o cliente vê antes de comprar. Mudar um destes campos volta a pedir revisão. */
export interface DigitalContent {
  name: string
  description: string
  images: string[]
  author: string
  topic: string
  level: string
  outcomes: string[]
  accessDays: number | null
  certificate: boolean
}

export interface DigitalInput extends DigitalContent {
  price: number
  salePrice: number | null
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
const line = (value: unknown) => text(value).replace(/\s+/g, ' ')

export function readDigital(kind: DigitalKind, body: Record<string, unknown> | null): DigitalInput {
  return {
    name: line(body?.name), description: text(body?.description), author: line(body?.author), topic: text(body?.topic),
    level: kind === 'course' ? text(body?.level) : '',
    images: Array.isArray(body?.images) ? body.images.filter((i): i is string => typeof i === 'string') : [],
    outcomes: Array.isArray(body?.outcomes) ? body.outcomes.map(line).filter(Boolean) : [],
    accessDays: typeof body?.accessDays === 'number' ? body.accessDays : null,
    certificate: kind === 'course' && body?.certificate === true,
    price: typeof body?.price === 'number' ? body.price : NaN,
    salePrice: body?.salePrice === null || body?.salePrice === undefined ? null : Number(body.salePrice),
  }
}

export function digitalError(kind: DigitalKind, d: DigitalInput): string {
  if (d.name.length < 3 || d.name.length > 120) return 'O título tem de ter entre 3 e 120 letras.'
  if (d.author.length < 2 || d.author.length > 80) return kind === 'course' ? 'Escreva quem dá o curso.' : 'Escreva quem é o autor.'
  if (d.description.length < 40 || d.description.length > 8000) return 'Conte em pelo menos 40 letras do que se trata.'
  if (!(TOPICS as readonly string[]).includes(d.topic)) return 'Escolha o tema.'
  if (kind === 'course' && !(LEVELS as readonly string[]).includes(d.level)) return 'Escolha o nível.'
  if (d.outcomes.length > MAX_OUTCOMES) return `Pode escrever até ${MAX_OUTCOMES} pontos.`
  if (d.outcomes.some((o) => o.length > 140)) return 'Cada ponto tem de caber em 140 letras.'
  if (!ACCESS_CHOICES.some((c) => c.days === d.accessDays)) return 'Escolha durante quanto tempo se pode ver.'
  if (d.images.length > 1) return 'A capa é só uma imagem.'
  return sellingError({ price: d.price, salePrice: d.salePrice, purchasePrice: null, stock: 1 })
}

const CONTENT_FIELDS = ['name', 'description', 'images', 'author', 'topic', 'level', 'outcomes', 'accessDays', 'certificate'] as const satisfies readonly (keyof DigitalContent)[]
export const digitalChanged = (before: DigitalContent, after: DigitalContent) =>
  CONTENT_FIELDS.some((f) => JSON.stringify(before[f]) !== JSON.stringify(after[f]))

export interface LessonShape {
  kind: 'video' | 'text'
  title: string
  text: string | null
  videoState: string
  files: { ready: boolean }[]
}

/** A aula já tem alguma coisa para mostrar? */
export const lessonReady = (l: LessonShape) =>
  l.kind === 'video' ? l.videoState === 'ready' || l.videoState === 'processing' : !!l.text?.trim() || l.files.some((f) => f.ready)

/** O que falta para poder ficar à venda. Vazio quando está pronto. */
export function missingToSell(kind: DigitalKind, p: { images: string[]; lessons: LessonShape[]; files: { ready: boolean }[] }): string {
  if (p.images.length === 0) return 'Ponha uma imagem de capa.'
  if (kind === 'download') return p.files.some((f) => f.ready) ? '' : 'Carregue pelo menos um ficheiro.'
  if (p.lessons.length === 0) return 'Ponha pelo menos uma aula.'
  const empty = p.lessons.find((l) => !lessonReady(l))
  return empty ? `A aula "${empty.title}" ainda está vazia.` : ''
}

/** "1 h 20 min". Vazio quando não há duração. */
export function durationLabel(seconds: number): string {
  if (seconds <= 0) return ''
  const minutes = Math.max(1, Math.round(seconds / 60))
  const hours = Math.floor(minutes / 60)
  return [hours && `${hours} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ')
}

export function sizeLabel(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '').replace('.', ',')} MB`
}

export const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
