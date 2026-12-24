import type { Decimal } from '../money/decimal'
import { tryParseDecimal } from '../money/decimal'
import { formatAmount } from '../money/format'
import type { Product, ProductId } from '../api/types'

function positivePrice(raw: string): Decimal | null {
  const value = tryParseDecimal(raw)
  return value && value.gt(0) ? value : null
}

export function formatProductPrice(product: Product | undefined): string | null {
  if (!product) return null
  const value = positivePrice(product.price)
  return value ? `${formatAmount(value, 2)} USD` : null
}

export function lowestProductPrice(
  products: Product[],
  ids: readonly ProductId[],
): string | null {
  let min: Decimal | null = null
  for (const product of products) {
    if (!(ids as readonly string[]).includes(product.id)) continue
    const value = positivePrice(product.price)
    if (value && (!min || value.lt(min))) min = value
  }
  return min ? `${formatAmount(min, 2)} USD` : null
}

export function calculatorSessionMinutes(product: Product | undefined): number {
  const grant = product?.grants.find(
    (item) =>
      item.type === 'calculator:session' &&
      Number.isInteger(item.ttlMinutes) &&
      item.ttlMinutes > 0,
  )
  return grant?.ttlMinutes ?? 30
}
