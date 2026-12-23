import { describe, expect, it } from 'vitest'
import type { Quote } from '../types'
import { countQuoteErrors } from './action'
import { calculateQuote, priceForQuote, validateQuote } from './calculate'

const baseQuote = (overrides: Partial<Quote> = {}): Quote => ({
  seller: { businessName: 'Taller Sur', name: 'Ana', address: 'La Habana', phone: '555', email: '' },
  client: { name: '', company: '', address: '', phone: '', email: '' },
  currency: 'CUP',
  usdRate: '24',
  items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '10' }],
  globalDiscount: '0',
  discountMode: 'percent',
  transport: '20',
  conditions: '',
  ...overrides,
})

describe('calculateQuote', () => {
  it('calcula línea, subtotal y total con descuento de línea', () => {
    const result = calculateQuote(baseQuote())

    expect(result.lines[0].lineSubtotal.toString()).toBe('180')
    expect(result.subtotal.toString()).toBe('180')
    expect(result.total.toString()).toBe('200')
    expect(result.itemCount).toBe(1)
  })

  it('aplica descuento global porcentual', () => {
    const result = calculateQuote(baseQuote({ globalDiscount: '10' }))

    expect(result.discountAmount.toString()).toBe('18')
    expect(result.total.toString()).toBe('182')
  })

  it('aplica descuento global fijo', () => {
    const result = calculateQuote(
      baseQuote({ globalDiscount: '25', discountMode: 'amount' }),
    )

    expect(result.discountAmount.toString()).toBe('25')
    expect(result.total.toString()).toBe('175')
  })

  it('limita el descuento global al subtotal', () => {
    const result = calculateQuote(
      baseQuote({ globalDiscount: '500', discountMode: 'amount' }),
    )

    expect(result.discountAmount.toString()).toBe('180')
    expect(result.total.toString()).toBe('20')
  })

  it('mantiene precisión decimal', () => {
    const quote = baseQuote({
      items: [{ id: 'i1', description: 'A', quantity: '3', unitPrice: '0.1', discountPercent: '0' }],
      transport: '0',
    })

    expect(calculateQuote(quote).total.toString()).toBe('0.3')
  })

  it('acepta lista vacía y calcula solo el transporte', () => {
    const result = calculateQuote(baseQuote({ items: [] }))

    expect(result.subtotal.isZero()).toBe(true)
    expect(result.total.toString()).toBe('20')
    expect(result.itemCount).toBe(0)
  })

  it('excluye líneas inválidas del cálculo', () => {
    const result = calculateQuote(
      baseQuote({
        items: [
          { id: 'bad1', description: 'Mala', quantity: '2.5', unitPrice: '100', discountPercent: '0' },
          { id: 'bad2', description: 'Negativa', quantity: '1', unitPrice: '-50', discountPercent: '0' },
          { id: 'good', description: 'Buena', quantity: '2', unitPrice: '30', discountPercent: '0' },
        ],
        transport: '10',
      }),
    )

    expect(result.lines.map((line) => line.id)).toEqual(['good'])
    expect(result.itemCount).toBe(1)
    expect(result.total.toString()).toBe('70')
  })
})

describe('validateQuote', () => {
  it('rechaza cantidades no enteras y precios negativos', () => {
    const errors = validateQuote(
      baseQuote({
        items: [
          { id: 'i1', description: 'Camisa', quantity: '2.5', unitPrice: '-1', discountPercent: '10' },
        ],
      }),
    )

    expect(errors.items.i1?.quantity).toBeDefined()
    expect(errors.items.i1?.unitPrice).toBeDefined()
  })

  it('exige el nombre del negocio', () => {
    const errors = validateQuote(
      baseQuote({ seller: { ...baseQuote().seller, businessName: '' } }),
    )

    expect(errors.seller).toBeDefined()
  })

  it('no bloquea la cotización por la tasa USD si no se convierte ningún producto', () => {
    const quote = baseQuote({ usdRate: '' })

    expect(validateQuote(quote).usdRate).toBeUndefined()
    expect(countQuoteErrors(validateQuote(quote))).toBe(0)
  })
})

describe('priceForQuote', () => {
  const reusable = {
    id: 'p1',
    name: 'Camisa',
    salePrice: '120',
    salePriceUsd: '5',
    currency: 'CUP' as const,
    source: 'calculator' as const,
  }

  it('usa el precio local cuando coincide la moneda', () => {
    expect(priceForQuote(reusable, baseQuote())).toBe('120')
  })

  it('convierte el precio al reutilizar de otra moneda', () => {
    const quote = baseQuote({ currency: 'USD', usdRate: '1' })

    expect(priceForQuote(reusable, quote)).toBe('5.00')
  })

  it('devuelve null si la moneda no coincide y no hay precio USD', () => {
    const quote = baseQuote({ currency: 'USD', usdRate: '1' })
    expect(priceForQuote({ ...reusable, salePriceUsd: undefined }, quote)).toBeNull()
  })

  it('devuelve null si la tasa USD no es positiva', () => {
    expect(priceForQuote(reusable, baseQuote({ currency: 'USD', usdRate: '0' }))).toBeNull()
    expect(priceForQuote(reusable, baseQuote({ currency: 'USD', usdRate: 'abc' }))).toBeNull()
  })
})

