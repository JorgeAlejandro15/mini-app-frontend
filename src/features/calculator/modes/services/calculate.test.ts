import { describe, expect, it } from 'vitest'
import { createServiceItem } from '../../constants'
import type { ServiceItemInput } from '../../types'
import { toReusableProduct } from '../../lib/reuse'
import { calculateServiceItem, validateServiceItem } from './calculate'

function item(overrides: Partial<ServiceItemInput> = {}): ServiceItemInput {
  return {
    ...createServiceItem('s1'),
    name: 'Landing',
    hours: '5',
    hourlyRate: '20',
    ...overrides,
  }
}

describe('calculateServiceItem', () => {
  it('calcula precio de proyecto y tarifa efectiva con horas por proyecto', () => {
    const r = calculateServiceItem(item({
      marginPercent: '0',
      directCosts: [{ id: 'd1', name: 'Hosting', amount: '30' }],
      quantity: '2',
    }))
    expect(r.directCosts.toString()).toBe('30')
    expect(r.laborCost.toString()).toBe('100')
    expect(r.salePrice.toString()).toBe('130')
    expect(r.effectiveHourlyRate.toString()).toBe('26')
    expect(r.totalHours.toString()).toBe('10')
  })

  it('aplica la misma advertencia de capacidad que Producción', () => {
    expect(calculateServiceItem(item({
      hours: '200',
      quantity: '2',
      operating: { monthlyFixedCosts: '1000', monthlyBillableHours: '100' },
    })).capacityWarning).toBe(true)
  })
})

describe('toReusableProduct', () => {
  it('publica el servicio como concepto reutilizable', () => {
    const calc = calculateServiceItem(item({ hours: '2', hourlyRate: '50', name: 'Landing' }))
    expect(toReusableProduct(calc)).toMatchObject({
      name: 'Landing',
      salePrice: calc.salePrice.toFixed(2),
      currency: 'CUP',
      source: 'calculator',
    })
  })
})

describe('validateServiceItem', () => {
  it('exige horas mayores que cero', () => {
    expect(validateServiceItem(item({ hours: '0' })).hours).toBeDefined()
  })

  it('rechaza tarifa no numérica', () => {
    expect(validateServiceItem(item({ hourlyRate: 'abc' })).hourlyRate).toBeDefined()
  })

  it('valida costes directos por id de línea', () => {
    const errors = validateServiceItem(item({
      directCosts: [{ id: 'dX', name: 'Hosting', amount: '' }],
    }))
    expect(errors['directCosts.dX.amount']).toBeDefined()
    expect(errors['directCosts.0.amount']).toBeUndefined()
  })
})
