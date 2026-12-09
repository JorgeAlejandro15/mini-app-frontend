import type { Product } from '../../../lib/api/types'
import { parseDecimal } from '../../../lib/money/decimal'
import { formatMoneyWithCode } from '../../../lib/money/format'

/** El importe lo fija el backend; el frontend solo lo formatea. */
export function formatQuotePriceLabel(products: Product[]): string | null {
  const single = products.find((item) => item.id === 'quote')
  const pack = products.find((item) => item.id === 'quote-pack-5')
  const parts: string[] = []
  if (single) parts.push(`${formatMoneyWithCode(parseDecimal(single.price), 'USD')} por cotización`)
  if (pack) parts.push(`${formatMoneyWithCode(parseDecimal(pack.price), 'USD')} por cinco`)
  return parts.length > 0 ? parts.join(' · ') : null
}

/** Sin el producto individual no se puede iniciar la compra. */
export function quoteProductsStatus(products: Product[]): 'ready' | 'error' {
  return products.some((item) => item.id === 'quote') ? 'ready' : 'error'
}
