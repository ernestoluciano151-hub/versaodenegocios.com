declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

/**
 * Google Ads (gtag.js) — etiqueta carregada directamente no <head> em
 * src/app/layout.tsx (script inline, não next/script — ver o comentário em
 * TrackingScripts.tsx sobre porque next/script não chegava a materializar-se
 * em produção neste projecto).
 */
export const GOOGLE_ADS_ID = 'AW-18436390889'

/** "send_to" do evento de conversão "Compra", criado no Google Ads. */
export const PURCHASE_CONVERSION_LABEL = `${GOOGLE_ADS_ID}/h-VSCPeZ1_AcEOn_k9dE`

/**
 * Dispara o evento de conversão "Compra" do Google Ads. Nunca lança erro —
 * se `window.gtag` não existir ainda (SSR, adblock, script bloqueado), fica
 * em silêncio, tal como o equivalente do Meta Pixel em lib/metaPixel.ts.
 */
export function trackPurchaseConversion(params: {
  value: number
  currency: string
  transactionId: string
}): void {
  if (typeof window === 'undefined' || !window.gtag) return
  window.gtag('event', 'conversion', {
    send_to: PURCHASE_CONVERSION_LABEL,
    value: params.value,
    currency: params.currency,
    transaction_id: params.transactionId,
  })
}
