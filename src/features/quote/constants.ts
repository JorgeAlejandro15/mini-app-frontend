import { createId } from '../../lib/id'
import type { DiscountMode, Quote, QuoteItem } from './types'

export const DEFAULT_PRESET_CONDITIONS = [
  'Válida por 15 días.',
  'Pago al contado.',
  'Precios sujetos a disponibilidad.',
] as const

export const MAX_QUOTE_ITEMS = 20

export const QUOTE_LIMIT_MESSAGE =
  'Alcanzaste el máximo de 20 productos. Para añadir más, descarga esta cotización y crea una nueva.'

export function canAddQuoteItem(items: QuoteItem[]): boolean {
  return items.length < MAX_QUOTE_ITEMS
}

export function createQuoteItem(id: string = createId()): QuoteItem {
  return { id, description: '', quantity: '1', unitPrice: '', discountPercent: '0' }
}

export function createEmptyQuote(): Quote {
  return {
    seller: { businessName: '', name: '', address: '', phone: '', email: '' },
    client: { name: '', company: '', address: '', phone: '', email: '' },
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
