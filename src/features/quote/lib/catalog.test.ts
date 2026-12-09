import { describe, expect, it } from 'vitest'
import type { Product } from '../../../lib/api/types'
import { formatQuotePriceLabel, quoteProductsStatus } from './catalog'

const product = (id: 'quote' | 'quote-pack-5', price: string): Product => ({
  id,
  name: id,
  description: '',
  priceCents: 15,
  price,
  currency: 'USD',
  grants: [],
})

describe('formatQuotePriceLabel', () => {
  it('usa el mismo formato para los dos productos del catálogo', () => {
    expect(formatQuotePriceLabel([product('quote', '0.15'), product('quote-pack-5', '0.49')])).toBe(
      '$\u00a00,15 USD por cotización · $\u00a00,49 USD por cinco',
    )
  })

  it('funciona cuando solo está disponible el producto individual', () => {
    expect(formatQuotePriceLabel([product('quote', '0.15')])).toBe('$\u00a00,15 USD por cotización')
  })

  it('devuelve null cuando no hay productos de cotización', () => {
    expect(formatQuotePriceLabel([])).toBeNull()
  })
})

describe('quoteProductsStatus', () => {
  it('marca error cuando falta el producto individual', () => {
    expect(quoteProductsStatus([product('quote-pack-5', '0.49')])).toBe('error')
  })

  it('marca listo cuando está el producto individual', () => {
    expect(quoteProductsStatus([product('quote', '0.15')])).toBe('ready')
  })
})
