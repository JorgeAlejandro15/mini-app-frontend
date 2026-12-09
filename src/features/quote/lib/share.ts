import { getQvaPay } from '../../../lib/qvapay/sdk'
import { formatMoneyWithCode } from '../../../lib/money/format'
import type { Quote, QuoteCalculation } from '../types'

const BASE_URL = 'https://wa.me/?text='
const MAX_LENGTH = 2048

function toUrl(text: string): string {
  return `${BASE_URL}${encodeURIComponent(text)}`
}

export function buildWhatsAppLink(quote: Quote, calculation: QuoteCalculation): string {
  const totalLine = `Total: ${formatMoneyWithCode(calculation.total, quote.currency)}`
  const transportLine = calculation.transport.gt(0)
    ? `Transporte: ${formatMoneyWithCode(calculation.transport, quote.currency)}`
    : ''
  const header = `Cotización de ${quote.seller.businessName || 'mi negocio'}`
  const client = quote.client.name || quote.client.company
    ? `Para: ${[quote.client.name, quote.client.company].filter(Boolean).join(' · ')}`
    : ''
  const items = calculation.lines.map(
    (line) => `• ${line.quantity} × ${line.description || 'Producto'} — ${formatMoneyWithCode(line.lineSubtotal, quote.currency)}`,
  )
  const conditions = quote.conditions.trim()

  const withConditions = [
    header,
    client,
    '',
    ...items,
    '',
    ...(transportLine ? [transportLine] : []),
    totalLine,
    ...(conditions ? ['', 'Condiciones:', conditions] : []),
  ]
    .filter((line) => line !== undefined)
    .join('\n')

  const withoutConditions = [
    header,
    client,
    '',
    ...items,
    '',
    ...(transportLine ? [transportLine] : []),
    totalLine,
  ].join('\n')
  const summarized = [
    header,
    ...(transportLine ? [transportLine] : []),
    totalLine,
    `${calculation.itemCount} productos`,
  ].join('\n')

  for (const candidate of [withConditions, withoutConditions, summarized, totalLine]) {
    const url = toUrl(candidate)
    if (url.length <= MAX_LENGTH) return url
  }

  return toUrl(totalLine.slice(0, 256))
}

export async function openWhatsApp(quote: Quote, calculation: QuoteCalculation): Promise<void> {
  const url = buildWhatsAppLink(quote, calculation)
  const sdk = getQvaPay()

  try {
    if (sdk) {
      await sdk.openLink(url)
      return
    }
    if (import.meta.env.DEV && typeof window !== 'undefined') {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'No se pudo compartir la cotización.'
    if (sdk?.ui?.toast) await sdk.ui.toast(message, { type: 'error' })
    else console.error(message)
  }
}
