import { describe, expect, it } from 'vitest'
import type { Quote } from '../types'
import { calculateQuote } from './calculate'
import { buildWhatsAppLink } from './share'

const baseQuote = (overrides: Partial<Quote> = {}): Quote => ({
  seller: { businessName: 'Taller Sur', name: 'Ana', address: 'La Habana', phone: '555', email: '' },
  client: { name: '', company: '', address: '', email: '' },
  currency: 'CUP',
  usdRate: '24',
  items: [{ id: 'i1', description: 'Camisa', quantity: '2', unitPrice: '100', discountPercent: '10' }],
  globalDiscount: '0',
  discountMode: 'percent',
  transport: '20',
  conditions: '',
  ...overrides,
})

describe('buildWhatsAppLink', () => {
  it('codifica el resumen y conserva el total', () => {
    const quote = baseQuote()
    const url = buildWhatsAppLink(quote, calculateQuote(quote))

    expect(url.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(url)).toContain('Total: $\u00a0200,00 CUP')
  })

  it('recorta conservando el total', () => {
    const quote = baseQuote({ conditions: 'Condición. '.repeat(500) })
    const url = buildWhatsAppLink(quote, calculateQuote(quote))

    expect(url.length).toBeLessThanOrEqual(2048)
    expect(decodeURIComponent(url)).toContain('Total: $\u00a0200,00 CUP')
  })

  it('incluye el transporte cuando es mayor que cero', () => {
    const quote = baseQuote()
    const text = decodeURIComponent(buildWhatsAppLink(quote, calculateQuote(quote)))

    expect(text).toContain('Transporte: $\u00a020,00 CUP')
  })

  it('omite el transporte cuando es cero', () => {
    const quote = baseQuote({ transport: '0' })
    const text = decodeURIComponent(buildWhatsAppLink(quote, calculateQuote(quote)))

    expect(text).not.toContain('Transporte')
  })
})
