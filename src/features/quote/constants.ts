import { createId } from '../../lib/id'
import type { DiscountMode, Quote, QuoteItem } from './types'

export const DEFAULT_PRESET_CONDITIONS = [
  'Válida por 15 días.',
  'Pago al contado.',
  'Precios sujetos a disponibilidad.',
] as const

export function createQuoteItem(id: string = createId()): QuoteItem {
  return { id, description: '', quantity: '1', unitPrice: '', discountPercent: '0' }
}

export function createEmptyQuote(): Quote {
  return {
    seller: { businessName: '', name: '', address: '', phone: '', email: '' },
    client: { name: '', company: '', address: '', email: '' },
    currency: 'CUP',
    usdRate: '24',
    items: [createQuoteItem()],
    globalDiscount: '0',
    discountMode: 'percent',
    transport: '0',
    conditions: '',
  }
}

export function isDiscountMode(value: string): value is DiscountMode {
  return value === 'percent' || value === 'amount'
}
