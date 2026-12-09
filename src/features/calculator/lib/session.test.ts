import { describe, expect, it, vi } from 'vitest'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { CurrencyCode } from '../../../lib/money/currency'
import type {
  BaseItemCalculation,
  BaseItemInput,
  ValidationErrors,
} from '../types'
import { calculateSession, validateBaseItem } from './session'

function base(overrides: Partial<BaseItemInput> = {}): BaseItemInput {
  return {
    id: 'i1',
    mode: 'commerce',
    name: 'Producto',
    quantity: '1',
    currency: 'CUP',
    usdRate: '24',
    marginPercent: '30',
    expensePercent: '0',
    rounding: 'none',
    ...overrides,
  }
}

type CalculationOverrides = Partial<BaseItemCalculation> & {
  materialsCost?: Decimal
  additionalCosts?: Decimal
}

function calculation(
  input: BaseItemInput,
  overrides: CalculationOverrides = {},
): BaseItemCalculation {
  return {
    id: input.id,
    mode: input.mode,
    name: input.name,
    currency: input.currency,
    quantity: 1,
    directCost: new Decimal(100),
    laborCost: ZERO,
    operatingCost: ZERO,
    expensesAmount: ZERO,
    totalUnitCost: new Decimal(100),
    totalCost: new Decimal(100),
    totalHours: new Decimal(2),
    breakEvenPrice: new Decimal(100),
    suggestedSalePrice: new Decimal(120),
    salePrice: new Decimal(120),
    unitProfit: new Decimal(20),
    totalRevenue: new Decimal(120),
    totalProfit: new Decimal(20),
    marginPercent: new Decimal('16.6666666666666666666666667'),
    markupPercent: new Decimal(20),
    effectiveHourlyRate: new Decimal(60),
    salePriceUsd: new Decimal(120),
    totalProfitUsd: new Decimal(20),
    totalCostUsd: new Decimal(100),
    belowCost: false,
    ...overrides,
  }
}

const calc = vi.fn((input: BaseItemInput): BaseItemCalculation => calculation(input))

const validate = vi.fn((input: BaseItemInput): ValidationErrors =>
  input.name === 'bad' ? { name: 'Escribe un nombre para el producto.' } : {},
)

function good(id: string, currency: CurrencyCode = 'CUP'): BaseItemInput {
  return base({ id, name: 'good', currency })
}

function bad(id: string): BaseItemInput {
  return base({ id, name: 'bad' })
}

describe('validateBaseItem', () => {
  it('exige nombre, cantidad entera y margen menor que 100', () => {
    const errors: ValidationErrors = {}
    validateBaseItem({ ...base(), name: '', quantity: '1.5', marginPercent: '100' }, errors)
    expect(errors).toMatchObject({
      name: 'Escribe un nombre para el producto.',
      quantity: expect.stringMatching(/entero/),
      marginPercent: 'El margen debe ser menor que 100 %.',
    })
  })

  it('acepta margen 99,99 y rechaza 100', () => {
    const ok: ValidationErrors = {}
    validateBaseItem({ ...base(), marginPercent: '99.99' }, ok)
    expect(ok.marginPercent).toBeUndefined()
    const bad: ValidationErrors = {}
    validateBaseItem({ ...base(), marginPercent: '100' }, bad)
    expect(bad.marginPercent).toBe('El margen debe ser menor que 100 %.')
  })

  it('exige tasa 1 cuando la moneda es USD', () => {
    const errors: ValidationErrors = {}
    validateBaseItem({ ...base(), currency: 'USD', usdRate: '24' }, errors)
    expect(errors.usdRate).toBe('La tasa debe ser 1 cuando la moneda es USD.')
  })

  it('dice que la cantidad debe ser entera antes que el mínimo', () => {
    const errors: ValidationErrors = {}
    validateBaseItem({ ...base(), quantity: '0.5' }, errors)
    expect(errors.quantity).toMatch(/entero/)
  })
})

describe('calculateSession', () => {
  it('separa inválidos y expone el primero', () => {
    const s = calculateSession([good('a'), bad('b'), good('c')], calc, validate)
    expect(s.items.map(i => i.id)).toEqual(['a', 'c'])
    expect(s.invalidIds).toEqual(['b'])
    expect(s.firstInvalidId).toBe('b')
    expect(s.invalidCount).toBe(1)
    expect(s.isValid).toBe(false)
    expect(s.isDownloadable).toBe(false)
  })

  it('agrega summary con tarifa ponderada y singleCurrency solo de válidos', () => {
    const s = calculateSession([good('a'), good('b', 'USD')], calc, validate)
    expect(s.singleCurrency).toBeNull()
    expect(s.summary.totalHours.toString()).toBe('4')
    expect(s.summary.weightedEffectiveHourlyRate.toString()).toBe('60')
  })

  it('agrega los componentes del summary como totales, no por unidad', () => {
    const scaled = vi.fn((input: BaseItemInput): BaseItemCalculation => calculation(input, {
      quantity: 3,
      directCost: new Decimal(200),
      materialsCost: new Decimal(200),
      additionalCosts: ZERO,
      laborCost: new Decimal(5),
      operatingCost: new Decimal(5),
      expensesAmount: new Decimal(10),
      totalUnitCost: new Decimal(220),
      totalCost: new Decimal(660),
      totalHours: new Decimal('1.5'),
    }))
    const s = calculateSession([good('a')], scaled, validate)

    expect(s.summary.materialsCost.toString()).toBe('600')
    expect(s.summary.laborCost.toString()).toBe('15')
    expect(s.summary.operatingCost.toString()).toBe('15')
    expect(s.summary.expensesAmount.toString()).toBe('30')
    expect(s.summary.directCost.toString()).toBe('600')
    expect(s.summary.totalCost.toString()).toBe('660')
  })

  it('calcula la tarifa efectiva en USD cuando hay monedas mixtas', () => {
    const mixed = vi.fn((input: BaseItemInput): BaseItemCalculation => calculation(input, {
      currency: input.currency,
      totalRevenue: input.currency === 'CUP' ? new Decimal(240) : new Decimal(10),
      salePriceUsd: new Decimal(10),
      totalHours: new Decimal(1),
      totalProfit: new Decimal(10),
      totalProfitUsd: new Decimal(10),
      totalCost: new Decimal(100),
    }))
    const s = calculateSession([good('a'), good('b', 'USD')], mixed, validate)

    expect(s.singleCurrency).toBeNull()
    expect(s.summary.totalRevenueUsd.toString()).toBe('20')
    expect(s.summary.totalHours.toString()).toBe('2')
    expect(s.summary.weightedEffectiveHourlyRate.toString()).toBe('10')
  })

  it('una sesión vacía es válida pero no descargable', () => {
    const s = calculateSession([], calc, validate)
    expect(s.isValid).toBe(true)
    expect(s.isDownloadable).toBe(false)
  })
})
