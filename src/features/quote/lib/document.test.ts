import { describe, expect, it } from 'vitest'
import { createEmptyQuote } from '../constants'
import type { Quote } from '../types'
import { calculateQuote } from './calculate'
import { businessName, cleanConditions, clientLines, clientPdfLines, quoteRows, sellerLines } from './document'

function baseQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    ...createEmptyQuote(),
    seller: {
      businessName: 'Taller Sur',
      name: 'Ana',
      address: 'La Habana',
      phone: '555',
      email: 'ana@example.com',
    },
    client: {
      name: 'Ana',
      company: '  ',
      address: '',
      phone: '555',
      email: 'ana@example.com',
    },
    items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '0' }],
    transport: '0',
    conditions: '  Válida  ',
    ...overrides,
  }
}

describe('documento de cotización compartido', () => {
  it('normaliza negocio, contactos y condiciones', () => {
    const quote = baseQuote()

    expect(businessName(quote, 'Tu negocio')).toBe('Taller Sur')
    expect(sellerLines(quote)).toEqual(['Ana', 'La Habana', '555', 'ana@example.com'])
    expect(clientLines(quote)).toEqual(['Ana', '555', 'ana@example.com'])
    expect(clientPdfLines(quote)).toEqual(['Ana', '555', 'ana@example.com'])
    expect(
      clientPdfLines({ ...quote, client: { ...quote.client, company: 'Café' } }),
    ).toEqual(['Café · Ana', '555', 'ana@example.com'])
    expect(cleanConditions(quote)).toBe('Válida')
  })

  it('usa el fallback del canal cuando no hay negocio', () => {
    expect(businessName(baseQuote({ seller: { ...baseQuote().seller, businessName: '  ' } }), 'Tu negocio')).toBe('Tu negocio')
  })

  it('omite las filas en cero y conserva descuento y transporte cuando aplican', () => {
    const plain = baseQuote()
    expect(quoteRows(calculateQuote(plain)).map((row) => row.label)).toEqual([
      'Subtotal',
      'Total',
    ])

    const withRows = baseQuote({
      globalDiscount: '10',
      transport: '20',
    })
    expect(quoteRows(calculateQuote(withRows)).map((row) => row.label)).toEqual([
      'Subtotal',
      'Descuento',
      'Transporte',
      'Total',
    ])
  })
})
