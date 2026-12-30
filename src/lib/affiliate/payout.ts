/** Como o afiliado pode receber. Usado no formulário, no admin e na validação. */
export const PAYOUT_METHODS: Record<string, string> = {
  bank_transfer: 'Transferência bancária',
  cash: 'Em mão, na loja',
}

export interface PayoutDetails {
  iban?: string
  holder?: string
}

export function payoutMethodLabel(method: string | null | undefined): string {
  if (method === 'multicaixa') return 'Multicaixa Express'
  return (method && PAYOUT_METHODS[method]) || 'Por definir'
}

export const cleanIban = (value: unknown) => String(value ?? '').replace(/[\s.-]/g, '').toUpperCase()

/** IBAN de Angola: AO, 2 dígitos de controlo e 21 algarismos, com a conta certa. */
export function isValidIban(value: unknown): boolean {
  const iban = cleanIban(value)
  if (!/^AO\d{23}$/.test(iban)) return false
  const digits = `${iban.slice(4)}1024${iban.slice(2, 4)}` // A=10, O=24
  let rest = 0
  for (const d of digits) rest = (rest * 10 + Number(d)) % 97
  return rest === 1
}

export const formatIban = (iban: string) => cleanIban(iban).replace(/(.{4})(?=.)/g, '$1 ')

type Payout = { amount: number; method: string; details?: { iban: string; holder: string } }

/** Lê e valida um pedido de pagamento, de um afiliado ou de uma loja parceira. */
export function readPayout(input: unknown): Payout | { error: string } {
  const body = input as { amount?: unknown; method?: unknown; details?: { iban?: unknown; holder?: unknown } } | null
  const amount = Math.round(Number(body?.amount) * 100) / 100
  if (!Number.isFinite(amount) || amount <= 0) return { error: 'O montante deve ser superior a zero.' }
  const method = body?.method
  if (typeof method !== 'string' || !Object.hasOwn(PAYOUT_METHODS, method)) return { error: 'Escolha como quer receber.' }
  if (method !== 'bank_transfer') return { amount, method }

  // Para transferir é preciso saber para onde
  const holder = String(body?.details?.holder ?? '').trim().slice(0, 120)
  if (!isValidIban(body?.details?.iban)) return { error: 'O IBAN não está certo. Tem de começar por AO06 e ter 25 caracteres.' }
  if (holder.length < 3) return { error: 'Escreva o nome do titular da conta.' }
  return { amount, method, details: { iban: cleanIban(body?.details?.iban), holder } }
}
