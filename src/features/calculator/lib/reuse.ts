import { syncProducts, type ReusableProduct } from '../../../lib/session/reusableProducts'
import type { BaseItemCalculation } from '../types'

let timer: ReturnType<typeof setTimeout> | undefined
let lastSignature: string | undefined

export function toReusableProduct(
  item: BaseItemCalculation & { name: string },
): ReusableProduct {
  return {
    id: item.id,
    name: item.name,
    salePrice: item.salePrice.toFixed(2),
    salePriceUsd: item.salePriceUsd.toFixed(2),
    currency: item.currency,
    source: 'calculator',
  }
}

export function syncCalculatorProducts(sessions: {
  commerce: ReusableProduct[]
  production: ReusableProduct[]
  services: ReusableProduct[]
}): void {
  const next = [
    ...sessions.commerce,
    ...sessions.production,
    ...sessions.services,
  ]
  const signature = JSON.stringify(next.map(product => [
    product.id,
    product.name,
    product.salePrice,
    product.salePriceUsd,
    product.currency,
  ]))
  if (signature === lastSignature) return
  if (timer) clearTimeout(timer)
  lastSignature = signature
  timer = setTimeout(() => {
    timer = undefined
    syncProducts(next)
  }, 300)
}
