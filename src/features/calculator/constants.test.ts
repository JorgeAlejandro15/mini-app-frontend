import { describe, expect, it } from 'vitest'
import { createCommerceItem, createItem, defaultUsdRateForCurrency } from './constants'

describe('createItem', () => {
  it('crea un comercio con modo, tasa y cantidad por defecto', () => {
    const item = createItem('commerce', 'c1')
    expect(item).toMatchObject({
      id: 'c1',
      mode: 'commerce',
      currency: 'CUP',
      usdRate: '24',
      quantity: '1',
      marginPercent: '30',
    })
  })

  it('crea producción y servicios con listas vacías y operating anidado', () => {
    expect(createItem('production', 'p1')).toMatchObject({
      mode: 'production',
      materials: [],
      additionalCosts: [],
      operating: { monthlyFixedCosts: '', monthlyBillableHours: '' },
    })
    expect(createItem('services', 's1')).toMatchObject({
      mode: 'services',
      directCosts: [],
      operating: { monthlyFixedCosts: '', monthlyBillableHours: '' },
    })
  })

  it('usa ids distintos en cada llamada', () => {
    expect(createCommerceItem().id).not.toBe(createCommerceItem().id)
  })
})

describe('defaultUsdRateForCurrency', () => {
  it('solo asume 24 para CUP y 1 para USD', () => {
    expect(defaultUsdRateForCurrency('USD')).toBe('1')
    expect(defaultUsdRateForCurrency('CUP')).toBe('24')
    for (const currency of ['EUR', 'MXN', 'COP', 'ARS', 'DOP', 'GTQ'] as const) {
      expect(defaultUsdRateForCurrency(currency)).toBe('')
    }
  })
})
