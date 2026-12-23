import type { Decimal } from '../../lib/money/decimal'
import type { CurrencyCode } from '../../lib/money/currency'

export type DiscountMode = 'percent' | 'amount'

export interface QuoteSeller {
  businessName: string
  name: string
  address: string
  phone: string
  email: string
}

export interface QuoteClient {
  name: string
  company: string
  address: string
  phone: string
  email: string
}

export interface QuoteItem {
  id: string
  description: string
  quantity: string
  unitPrice: string
  discountPercent: string
}

export interface Quote {
  seller: QuoteSeller
  client: QuoteClient
  currency: CurrencyCode
  usdRate: string
  items: QuoteItem[]
  globalDiscount: string
  discountMode: DiscountMode
  transport: string
  conditions: string
}

export interface QuoteLine {
  id: string
  description: string
  quantity: number
  unitPrice: Decimal
  lineSubtotal: Decimal
}

export interface QuoteCalculation {
  lines: QuoteLine[]
  subtotal: Decimal
  discountAmount: Decimal
  transport: Decimal
  total: Decimal
  currency: CurrencyCode
  itemCount: number
}

export interface QuoteItemErrors {
  description?: string
  quantity?: string
  unitPrice?: string
  discountPercent?: string
}

export interface QuoteValidationErrors {
  seller?: string
  globalDiscount?: string
  transport?: string
  usdRate?: string
  items: Record<string, QuoteItemErrors>
}
