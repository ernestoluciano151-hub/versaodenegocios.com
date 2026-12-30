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
