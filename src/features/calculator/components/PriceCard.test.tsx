// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { BaseItemCalculation } from '../types'
import { PriceCard } from './PriceCard'

afterEach(cleanup)

function calculation(overrides: Partial<BaseItemCalculation> = {}): BaseItemCalculation {
  return {
    id: 'c1',
    mode: 'commerce',
    name: 'Camisa',
    currency: 'CUP',
    quantity: 1,
    directCost: new Decimal(100),
    laborCost: ZERO,
    operatingCost: ZERO,
    expensesAmount: ZERO,
    totalUnitCost: new Decimal(100),
    totalCost: new Decimal(100),
    totalHours: ZERO,
    breakEvenPrice: new Decimal(100),
    suggestedSalePrice: new Decimal('142.8571428571428571428571429'),
    salePrice: new Decimal(142),
    unitProfit: new Decimal(42),
    totalRevenue: new Decimal(142),
    totalProfit: new Decimal(42),
    marginPercent: new Decimal('29.5774647887323943661971831'),
    markupPercent: new Decimal(42),
    effectiveHourlyRate: ZERO,
    salePriceUsd: new Decimal('5.916666666666666666666666667'),
    totalProfitUsd: new Decimal('1.75'),
    totalCostUsd: new Decimal('4.166666666666666666666666667'),
    belowCost: false,
    ...overrides,
  }
}

it('muestra el precio final, el margen real y el precio sugerido al redondear', () => {
  render(
    <PriceCard
      calculation={calculation()}
      rounding="down"
      noun="producto"
      onRoundingChange={() => {}}
    />,
  )

  expect(screen.getByText('Precio de venta final')).toBeTruthy()
  expect(screen.getByText(/Margen real 29,6 %/)).toBeTruthy()
  expect(screen.getByText(/Markup real 42,0 %/)).toBeTruthy()
  expect(screen.getByText(/Redondeado desde/)).toBeTruthy()
  expect(screen.getByText(/142,86 CUP/)).toBeTruthy()
})

it('mantiene la etiqueta de recomendado sin redondeo', () => {
  const exact = calculation({
    salePrice: new Decimal('142.8571428571428571428571429'),
    unitProfit: new Decimal('42.8571428571428571428571429'),
    totalRevenue: new Decimal('142.8571428571428571428571429'),
    totalProfit: new Decimal('42.8571428571428571428571429'),
    marginPercent: new Decimal(30),
    markupPercent: new Decimal('42.85714285714285714285714286'),
  })

  render(
    <PriceCard
      calculation={exact}
      rounding="none"
      noun="producto"
      onRoundingChange={() => {}}
    />,
  )

  expect(screen.getByText('Precio de venta recomendado')).toBeTruthy()
  expect(screen.queryByText(/Redondeado desde/)).toBeNull()
})

it('adapta la etiqueta a servicios', () => {
  render(
    <PriceCard
      calculation={calculation({ mode: 'services', name: 'Landing' })}
      rounding="down"
      noun="proyecto"
      onRoundingChange={() => {}}
    />,
  )

  expect(screen.getByText('Precio del servicio final')).toBeTruthy()
})

it('marca en rojo el precio cuando se vende por debajo del coste', () => {
  render(
    <PriceCard
      calculation={calculation({ belowCost: true })}
      rounding="down"
      noun="producto"
      onRoundingChange={() => {}}
    />,
  )

  expect(screen.getByText('Estás vendiendo por debajo del coste')).toBeTruthy()
  expect(screen.getByText('Precio de venta final').closest('section')?.className).toContain('border-danger')
})
