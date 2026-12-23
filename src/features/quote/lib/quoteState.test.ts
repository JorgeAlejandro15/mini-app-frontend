import { describe, expect, it } from 'vitest'
import type { Quote } from '../types'
import { createEmptyQuote } from '../constants'
import { changeCurrency, hasQuoteChanges, withSuggestedConditions } from './quoteState'

const baseQuote = (overrides: Partial<Quote> = {}): Quote => ({
  seller: { businessName: 'Taller Sur', name: 'Ana', address: 'La Habana', phone: '555', email: '' },
  client: { name: 'Carlos', company: 'Café', address: 'Havana', phone: '555', email: 'c@example.com' },
  currency: 'CUP',
  usdRate: '24',
  items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '0' }],
  globalDiscount: '0',
  discountMode: 'percent',
  transport: '20',
  conditions: '',
  ...overrides,
})

describe('withSuggestedConditions', () => {
  it('rellena las condiciones con el texto sugerido', () => {
    const result = withSuggestedConditions(baseQuote())

    expect(result.conditions).toBe(
      'Válida por 15 días. Pago al contado. Precios sujetos a disponibilidad.',
    )
  })
})

describe('hasQuoteChanges', () => {
  it('detecta cambios aunque solo se llene el cliente o el transporte', () => {
    const empty = createEmptyQuote()

    expect(hasQuoteChanges(empty)).toBe(false)
    expect(hasQuoteChanges({ ...empty, client: { ...empty.client, name: 'Ana' } })).toBe(true)
    expect(hasQuoteChanges({ ...empty, client: { ...empty.client, phone: '555' } })).toBe(true)
    expect(hasQuoteChanges({ ...empty, transport: '5' })).toBe(true)
    expect(hasQuoteChanges({ ...empty, currency: 'USD', usdRate: '24' })).toBe(true)
    expect(hasQuoteChanges({ ...empty, discountMode: 'amount' })).toBe(true)
  })
})

describe('changeCurrency', () => {
  it('pide una tasa nueva en lugar de reutilizar la anterior', () => {
    const result = changeCurrency(baseQuote(), 'EUR')

    expect(result.currency).toBe('EUR')
    expect(result.usdRate).toBe('')
    expect(result.items[0].unitPrice).toBe('100')
  })
})
