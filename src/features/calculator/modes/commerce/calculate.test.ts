import { describe, expect, it } from 'vitest'
import { createCommerceItem } from '../../constants'
import type { CommerceItemInput } from '../../types'
import { calculateCommerceItem, validateCommerceItem } from './calculate'

function item(overrides: Partial<CommerceItemInput> = {}): CommerceItemInput {
  return {
    ...createCommerceItem('c1'),
    name: 'Camisa',
    unitCost: '100',
    ...overrides,
  }
}

describe('calculateCommerceItem', () => {
  it('calcula comisión sobre coste y precio con margen sobre venta', () => {
    const r = calculateCommerceItem(item({ unitCost: '100', expensePercent: '10', marginPercent: '25' }))
    expect(r.directCost.toString()).toBe('100')
    expect(r.expensesAmount.toString()).toBe('10')
    expect(r.totalUnitCost.toString()).toBe('110')
    expect(r.salePrice.toString()).toBe('146.6666666666666666666666667')
  })

  it('ya no expone precio mayorista', () => {
    expect(calculateCommerceItem(item())).not.toHaveProperty('wholesalePrice')
  })

  it('aplica redondeo y conversión USD', () => {
    const r = calculateCommerceItem(item({ marginPercent: '20', rounding: 'down', usdRate: '2' }))
    expect(r.salePrice.toString()).toBe('125')
    expect(r.salePriceUsd.toString()).toBe('62.5')
  })
})

describe('validateCommerceItem', () => {
  it('valida costes no negativos y campos vacíos como cero', () => {
    expect(validateCommerceItem(item({ unitCost: '-1' })).unitCost).toMatch(/negativo/)
    expect(validateCommerceItem(item({ transport: '', packaging: '', otherCosts: '' }))).toEqual({})
  })

  it('confirma la tasa 1 para USD', () => {
    expect(validateCommerceItem(item({ currency: 'USD', usdRate: '24' })).usdRate).toBe('La tasa debe ser 1 cuando la moneda es USD.')
  })
})
