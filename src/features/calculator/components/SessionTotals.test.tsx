// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { BaseItemCalculation, ModeSummary, SessionCalculation } from '../types'
import { SessionTotals } from './SessionTotals'

afterEach(cleanup)

function item(id: string, name: string, currency: 'CUP' | 'USD'): BaseItemCalculation {
  return {
    id,
    mode: 'commerce',
    name,
    currency,
    quantity: 1,
    directCost: ZERO,
    laborCost: ZERO,
    operatingCost: ZERO,
    expensesAmount: ZERO,
    totalUnitCost: ZERO,
    totalCost: ZERO,
    totalHours: ZERO,
    breakEvenPrice: ZERO,
    suggestedSalePrice: new Decimal(10),
    salePrice: new Decimal(10),
    unitProfit: ZERO,
    totalRevenue: new Decimal(10),
    totalProfit: new Decimal(30),
    marginPercent: ZERO,
    markupPercent: ZERO,
    effectiveHourlyRate: ZERO,
    salePriceUsd: new Decimal(10),
    totalProfitUsd: new Decimal(30),
    totalCostUsd: ZERO,
    belowCost: false,
  }
}

function session(overrides: Partial<ModeSummary> = {}): SessionCalculation<BaseItemCalculation> {
  return {
    items: [item('a', 'Producto A', 'CUP'), item('b', 'Producto B', 'USD')],
    invalidIds: [],
    errors: {},
    summary: {
      directCost: new Decimal(100),
      materialsCost: new Decimal(100),
      additionalCosts: ZERO,
      laborCost: new Decimal(50),
      operatingCost: ZERO,
      expensesAmount: ZERO,
      totalCost: new Decimal(150),
      totalHours: ZERO,
      weightedEffectiveHourlyRate: ZERO,
      totalRevenue: new Decimal(200),
      totalProfit: new Decimal(50),
      totalRevenueUsd: new Decimal(10),
      totalProfitUsd: new Decimal(-40),
      totalCostUsd: new Decimal(50),
      ...overrides,
    },
    singleCurrency: null,
    isValid: true,
    invalidCount: 0,
    isDownloadable: true,
  }
}

it('usa el signo del beneficio mostrado en USD cuando hay monedas mixtas', () => {
  const { container } = render(<SessionTotals session={session()} noun="productos" />)
  const danger = Array.from(container.querySelectorAll('.text-danger'))

  expect(danger).toHaveLength(2)
  expect(danger.every(node => node.textContent?.includes('-40,00'))).toBe(true)
})

it('no muestra el desglose sin convertir en una sesión mixta', () => {
  render(<SessionTotals session={session()} noun="productos" />)
  expect(screen.queryByText(/Materiales · mano de obra · gastos/)).toBeNull()
})

it('etiqueta el precio unitario y el beneficio total de la lista', () => {
  render(<SessionTotals session={session()} noun="productos" />)
  const row = screen.getByText('Producto A').closest('li')

  expect(row?.textContent).toContain('u.')
  expect(row?.textContent).toContain('total')
})

it('no repite el equivalente en USD cuando la sesión es mixta', () => {
  render(<SessionTotals session={session()} noun="productos" />)

  expect(screen.getByText('Ingresos (USD)')).toBeTruthy()
  expect(screen.queryByText('Equivalente en USD')).toBeNull()
})
