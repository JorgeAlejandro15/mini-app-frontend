import type { ProductId } from '../../lib/api/types'
import type { CurrencyCode } from '../../lib/money/currency'
import { createId } from '../../lib/id'
import type {
  CalculatorItemInput,
  CalculatorMode,
  CommerceItemInput,
  ProductionItemInput,
  RoundingMode,
  ServiceItemInput,
} from './types'

export const CALCULATOR_PRODUCT_ID: ProductId = 'calculator'
export const MAX_ITEMS_PER_MODE = 20
export const MAX_LINES = 20
export const SESSION_MINUTES = 35
export const DEFAULT_MARGIN_PERCENT = '30'
export const DEFAULT_USD_RATE = '24'

export function defaultUsdRateForCurrency(currency: CurrencyCode): string {
  if (currency === 'USD') return '1'
  if (currency === 'CUP') return DEFAULT_USD_RATE
  return ''
}

export const DEFAULT_ROUNDING: RoundingMode = 'none'
export const MAX_QUANTITY = 100_000

function baseItem(mode: CalculatorMode, id: string) {
  return {
    id,
    mode,
    name: '',
    quantity: '1',
    currency: 'CUP' as const,
    usdRate: DEFAULT_USD_RATE,
    marginPercent: DEFAULT_MARGIN_PERCENT,
    expensePercent: '0',
    rounding: DEFAULT_ROUNDING,
  }
}

export function createCommerceItem(id: string = createId()): CommerceItemInput {
  return {
    ...baseItem('commerce', id),
    mode: 'commerce',
    unitCost: '',
    transport: '0',
    packaging: '0',
    otherCosts: '0',
  }
}

export function createProductionItem(id: string = createId()): ProductionItemInput {
  return {
    ...baseItem('production', id),
    mode: 'production',
    materials: [],
    hours: '0',
    laborMode: 'hourly',
    hourlyRate: '0',
    fixedLabor: '0',
    additionalCosts: [],
    operating: { monthlyFixedCosts: '', monthlyBillableHours: '' },
  }
}

export function createServiceItem(id: string = createId()): ServiceItemInput {
  return {
    ...baseItem('services', id),
    mode: 'services',
    hours: '0',
    hourlyRate: '0',
    directCosts: [],
    operating: { monthlyFixedCosts: '', monthlyBillableHours: '' },
  }
}

export function createItem(mode: CalculatorMode, id: string = createId()): CalculatorItemInput {
  switch (mode) {
    case 'commerce':
      return createCommerceItem(id)
    case 'production':
      return createProductionItem(id)
    case 'services':
      return createServiceItem(id)
  }
}
