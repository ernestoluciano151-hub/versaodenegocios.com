/**
 * Regras e recomendação de comissões.
 *
 * Cada lojista escolhe a percentagem dos seus produtos, dentro de limites que
 * evitam vender com prejuízo: a comissão sai sempre da margem (preço de venda
 * menos preço de custo) e nunca pode levar mais do que uma parte dela.
 *
 * Sem dependências de servidor: o ecrã do lojista mostra os mesmos valores que
 * a API valida e que a encomenda usa.
 */

export interface CommissionRules {
  /** Comissão mais baixa e mais alta que se pode escolher (%) */
  minCommission: number
  maxCommission: number
  /** Parte da margem que a comissão pode levar, no máximo (%) */
  maxMarginShare: number
  /** Limite para produtos sem preço de custo (%) */
  maxWithoutCost: number
}

export const DEFAULT_RULES: CommissionRules = { minCommission: 0.5, maxCommission: 15, maxMarginShare: 40, maxWithoutCost: 3 }

/** As percentagens andam de meio em meio ponto, para não haver valores soltos. */
export const COMMISSION_STEP = 0.5

export interface CommissionProduct {
  /** Preço a que se vende hoje, já com promoção */
  price: number
  cost: number | null
  stock: number
  /** Unidades vendidas nos últimos 60 dias */
  recentSales: number
  /** Há quantos dias está na loja */
  ageDays: number
}

export interface Recommendation {
  /** null = não compensa pôr em afiliados */
  rate: number | null
  /** Máximo permitido hoje para este produto */
  cap: number
  /** Margem em % do preço; null se faltar o preço de custo */
  margin: number | null
  /** Falta o preço de custo: é só uma estimativa pelo preço */
  estimate: boolean
  reason: string
}

const floorStep = (value: number) => Math.floor(value / COMMISSION_STEP + 1e-9) * COMMISSION_STEP
const isStep = (value: number) => Math.abs(value / COMMISSION_STEP - Math.round(value / COMMISSION_STEP)) < 1e-9
const percent = (value: number) => `${value.toLocaleString('pt-AO', { maximumFractionDigits: 1 })}%`

export function productMargin(price: number, cost: number | null): number | null {
  if (!cost || cost <= 0 || price <= 0) return null
  return ((price - cost) / price) * 100
}

/** Comissão mais alta que as regras deixam para este preço e custo. */
export function commissionCap(price: number, cost: number | null, rules: CommissionRules): number {
  const margin = productMargin(price, cost)
  const limit = margin === null ? rules.maxWithoutCost : Math.max(0, margin) * (rules.maxMarginShare / 100)
  const cap = floorStep(Math.min(rules.maxCommission, limit))
  return cap >= rules.minCommission ? cap : 0
}

/** Percentagem que vale mesmo: se o preço baixar, desce com a margem. */
export function effectiveRate(rate: number | null, price: number, cost: number | null, rules: CommissionRules): number {
  if (!rate || rate <= 0) return 0
  return Math.min(rate, commissionCap(price, cost, rules))
}

/** Parte da margem que se propõe dar, conforme o produto anda. */
function marginShare(p: CommissionProduct): { share: number; why: string } {
  if (p.stock <= 2) return { share: 15, why: 'Há pouco stock, não precisa de muito incentivo.' }
  if (p.recentSales >= 3) return { share: 20, why: 'Já se vende bem sozinho.' }
  if (p.recentSales === 0 && p.ageDays >= 60) return { share: 35, why: 'Está parado há 60 dias ou mais, vale a pena puxar por ele.' }
  return { share: 25, why: 'A comissão leva cerca de um quarto da margem.' }
}

/** Sem preço de custo só dá para estimar: quanto mais caro, mais baixa a percentagem. */
function rateByPrice(price: number): number {
  if (price < 50_000) return 3
  if (price < 250_000) return 2
  if (price < 750_000) return 1.5
  return 1
}

export function recommendCommission(p: CommissionProduct, rules: CommissionRules): Recommendation {
  const margin = productMargin(p.price, p.cost)
  const cap = commissionCap(p.price, p.cost, rules)

  if (margin === null) {
    const rate = Math.min(rateByPrice(p.price), cap)
    return {
      rate: rate >= rules.minCommission ? rate : null, cap, margin, estimate: true,
      reason: 'Estimativa pelo preço. Preencha o preço de custo para uma recomendação certa.',
    }
  }
  if (cap === 0) {
    return {
      rate: null, cap, margin, estimate: false,
      reason: margin <= 0
        ? 'Está a ser vendido sem margem. Uma comissão dava prejuízo.'
        : `A margem é de ${percent(margin)}, pequena de mais para pagar comissão.`,
    }
  }

  const { share, why } = marginShare(p)
  const rate = Math.min(cap, Math.max(rules.minCommission, floorStep(margin * (share / 100))))
  return { rate, cap, margin, estimate: false, reason: `Margem de ${percent(margin)}. ${why}` }
}

/** Mensagem de erro se a percentagem não respeitar as regras; '' se estiver certa. */
export function commissionError(rate: number, price: number, cost: number | null, rules: CommissionRules): string {
  if (!Number.isFinite(rate)) return 'Escreva um número.'
  if (!isStep(rate)) return 'Use valores de meio em meio ponto, como 2 ou 2,5.'
  const cap = commissionCap(price, cost, rules)
  if (cap === 0) return 'A margem deste produto não chega para pagar comissão.'
  if (rate < rules.minCommission) return `O mínimo é ${percent(rules.minCommission)}.`
  if (rate > cap) {
    return productMargin(price, cost) === null
      ? `Sem preço de custo, o máximo é ${percent(cap)}.`
      : `O máximo para este produto é ${percent(cap)}, por causa da margem.`
  }
  return ''
}

/** As regras do lojista também têm de fazer sentido entre si. */
export function rulesError(r: CommissionRules): string {
  const all = [r.minCommission, r.maxCommission, r.maxMarginShare, r.maxWithoutCost]
  if (all.some((v) => !Number.isFinite(v))) return 'Preencha todos os campos com números.'
  if ([r.minCommission, r.maxCommission, r.maxWithoutCost].some((v) => !isStep(v))) return 'Use valores de meio em meio ponto, como 2 ou 2,5.'
  if (r.minCommission < COMMISSION_STEP) return `A comissão mínima não pode ser menor que ${percent(COMMISSION_STEP)}.`
  if (r.maxCommission < r.minCommission) return 'A comissão máxima tem de ser maior que a mínima.'
  if (r.maxCommission > 50) return 'A comissão máxima não pode passar de 50%.'
  if (r.maxMarginShare < 5 || r.maxMarginShare > 80) return 'A parte da margem tem de ficar entre 5% e 80%.'
  if (r.maxWithoutCost < 0 || r.maxWithoutCost > 10) return 'O limite sem preço de custo tem de ficar entre 0% e 10%.'
  return ''
}

export const formatRate = percent
