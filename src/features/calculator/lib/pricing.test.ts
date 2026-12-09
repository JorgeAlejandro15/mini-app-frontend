import { describe, expect, it } from 'vitest'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { PricingInput } from './pricing'
import {
  calculateEffectiveHourlyRate,
  calculatePricing,
  prorateOperatingCost,
  resolveUsdRate,
  roundSalePrice,
} from './pricing'

function base(overrides: Partial<PricingInput> = {}): PricingInput {
  return {
    directCost: ZERO,
    laborCost: ZERO,
    operatingCost: ZERO,
    hoursPerUnit: ZERO,
    expensePercent: '0',
    marginPercent: '30',
    quantity: '1',
    currency: 'CUP',
    usdRate: '24',
    rounding: 'none',
    ...overrides,
  }
}

describe('calculatePricing', () => {
  it('aplica margen sobre venta, nunca markup', () => {
    const r = calculatePricing(base({ directCost: new Decimal(100), marginPercent: '20' }))
    expect(r.salePrice.toString()).toBe('125')
    expect(r.markupPercent.toString()).toBe('25')
    expect(r.marginPercent.toString()).toBe('20')
  })

  it('multiplica totales por cantidad sin cambiar el coste unitario', () => {
    const r = calculatePricing(base({
      directCost: new Decimal(30),
      hoursPerUnit: new Decimal(2),
      quantity: '4',
      marginPercent: '30',
    }))
    expect(r.totalUnitCost.toString()).toBe('30')
    expect(r.totalCost.toString()).toBe('120')
    expect(r.totalHours.toString()).toBe('8')
  })

  it('convierte el coste total con la tasa, sin depender del precio', () => {
    const r = calculatePricing(base({
      directCost: new Decimal(100),
      quantity: '3',
      currency: 'CUP',
      usdRate: '24',
    }))
    expect(r.totalCostUsd.toString()).toBe('12.5')
  })

  it('fija la tasa en 1 para USD y respeta 24 para CUP', () => {
    expect(resolveUsdRate('USD', '24').toString()).toBe('1')
    expect(resolveUsdRate('CUP', '24').toString()).toBe('24')
  })

  it('redondea a unidades sin vender a cero', () => {
    expect(roundSalePrice(new Decimal('0.40'), 'down').toString()).toBe('1')
    expect(roundSalePrice(new Decimal(0), 'up').toString()).toBe('0')
    expect(roundSalePrice(new Decimal('12.49'), 'none').toString()).toBe('12.49')
  })

  it('prorratea gastos por hora y calcula tarifa efectiva con el precio final', () => {
    expect(prorateOperatingCost('1000', '100', new Decimal('2')).toString()).toBe('20')
    expect(calculateEffectiveHourlyRate(new Decimal('180'), new Decimal('2')).toString()).toBe('90')
  })

  it('devuelve directCost sin incluir mano de obra ni operativos', () => {
    const r = calculatePricing(base({
      directCost: new Decimal(10),
      laborCost: new Decimal(4),
      operatingCost: new Decimal(6),
      marginPercent: '0',
    }))
    expect(r.directCost.toString()).toBe('10')
    expect(r.laborCost.toString()).toBe('4')
    expect(r.operatingCost.toString()).toBe('6')
  })

  it('marca beneficio negativo cuando el redondeo baja el precio por debajo del coste', () => {
    expect(calculatePricing(base({ directCost: new Decimal(100), marginPercent: '0', rounding: 'down' })).belowCost).toBe(false)
    expect(calculatePricing(base({ directCost: new Decimal('100.5'), marginPercent: '0', rounding: 'down' })).belowCost).toBe(true)
  })
})
