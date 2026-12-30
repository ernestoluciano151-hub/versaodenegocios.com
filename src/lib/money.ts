/** Lê um valor escrito à mão: "25000", "25.000", "25 000" ou "25.000,50". Inválido dá NaN. */
export function parseMoney(value: string): number {
  const clean = value.replace(/kz/i, '').replace(/\s/g, '')
  if (!/^\d{1,3}(\.\d{3})+(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(clean)) return NaN
  const grouped = /^\d{1,3}(\.\d{3})+/.test(clean) ? clean.replace(/\./g, '') : clean
  return Number(grouped.replace(',', '.'))
}
