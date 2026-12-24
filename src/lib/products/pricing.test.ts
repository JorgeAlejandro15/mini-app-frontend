import { describe, expect, it } from 'vitest'
import type { Product, ProductId } from '../api/types'
import {
  calculatorSessionMinutes,
  formatProductPrice,
  lowestProductPrice,
} from './pricing'

const product = (id: ProductId, price: string, grants: Product['grants'] = []): Product => ({
  id,
  name: id,
  description: '',
  priceCents: 19,
  price,
  currency: 'USD',
  grants,
})

describe('pricing', () => {
  it('formatea el precio del producto con coma decimal y sin number', () => {
    expect(formatProductPrice(product('quote', '0.19'))).toBe('0,19 USD')
    expect(formatProductPrice(product('quote', 'abc'))).toBeNull()
    expect(formatProductPrice(product('quote', '0'))).toBeNull()
    expect(formatProductPrice(undefined)).toBeNull()
  })

  it('elige el catálogo más barato entre 30 y 90 días', () => {
    const ids = ['catalog-30d', 'catalog-90d'] as const
    expect(
      lowestProductPrice(
        [product('catalog-30d', '0.99'), product('catalog-90d', '1.49')],
        ids,
      ),
    ).toBe('0,99 USD')
    expect(
      lowestProductPrice(
        [product('catalog-30d', '1.99'), product('catalog-90d', '1.49')],
        ids,
      ),
    ).toBe('1,49 USD')
    expect(lowestProductPrice([], ids)).toBeNull()
  })

  it('lee los minutos de sesión del grant de calculadora', () => {
    expect(
      calculatorSessionMinutes(
        product('calculator', '0.19', [
          { type: 'calculator:session', ttlMinutes: 45 },
        ]),
      ),
    ).toBe(45)
    expect(calculatorSessionMinutes(product('calculator', '0.19'))).toBe(30)
    expect(
      calculatorSessionMinutes(
        product('calculator', '0.19', [
          { type: 'calculator:session', ttlMinutes: 0 },
        ]),
      ),
    ).toBe(30)
  })
})
