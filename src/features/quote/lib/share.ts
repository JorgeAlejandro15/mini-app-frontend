import { formatMoneyWithCode } from '../../../lib/money/format'
import { getQvaPay } from '../../../lib/qvapay/sdk'
import {
  businessName,
  canIncludeUsd,
  cleanConditions,
  clientHeading,
  usdEquivalent,
} from '../lib/document'
import type { Quote, QuoteCalculation } from '../types'

const BASE_URL = 'https://wa.me/?text='
const MAX_LENGTH = 2048

export interface ShareOptions {
  includeUsd?: boolean
}

function toUrl(text: string): string {
  return `${BASE_URL}${encodeURIComponent(text)}`
}

/** Un único salto en blanco entre bloques, nunca el doble que mostraba antes. */
function joinBlocks(lines: string[]): string {
  return lines.join('\n').replace(/\n{3,}/g, '\n\n')
}

export function buildWhatsAppLink(
  quote: Quote,
  calculation: QuoteCalculation,
  options: ShareOptions = {},
): string {
  const totalLine = `Total: ${formatMoneyWithCode(calculation.total, quote.currency)}`
  const usd = options.includeUsd && canIncludeUsd(quote) ? usdEquivalent(quote, calculation) : null
  const usdLine = usd ? `Equivalente: ${formatMoneyWithCode(usd, 'USD')}` : ''
  const transportLine = calculation.transport.gt(0)
    ? `Transporte: ${formatMoneyWithCode(calculation.transport, quote.currency)}`
    : ''
  const header = `Cotización de ${businessName(quote, 'mi negocio')}`
  const client = clientHeading(quote) ? `Para: ${clientHeading(quote)}` : ''
  const items = calculation.lines.map(
    (line) => `• ${line.quantity} × ${line.description || 'Producto'} — ${formatMoneyWithCode(line.lineSubtotal, quote.currency)}`,
  )
  const conditions = cleanConditions(quote)
  const usdLines = usdLine ? [usdLine] : []
  const transportLines = transportLine ? [transportLine] : []

  const withConditions = joinBlocks([
    header,
    client,
    '',
    ...items,
    '',
    ...transportLines,
    totalLine,
    ...usdLines,
    ...(conditions ? ['', 'Condiciones:', conditions] : []),
  ])

  const withoutConditions = joinBlocks([
    header,
    client,
    '',
    ...items,
    '',
    ...transportLines,
    totalLine,
    ...usdLines,
  ])

  const summarized = joinBlocks([
    header,
    ...transportLines,
    totalLine,
    ...usdLines,
    `${calculation.itemCount} productos`,
  ])

  for (const candidate of [withConditions, withoutConditions, summarized, joinBlocks([totalLine, ...usdLines])]) {
    const url = toUrl(candidate)
    if (url.length <= MAX_LENGTH) return url
  }

  return toUrl(joinBlocks([totalLine, ...usdLines]).slice(0, 256))
}

export async function openWhatsApp(
  quote: Quote,
  calculation: QuoteCalculation,
  options: ShareOptions = {},
): Promise<void> {
  const url = buildWhatsAppLink(quote, calculation, options)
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
