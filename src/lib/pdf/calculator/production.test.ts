import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { SessionCalculation, ProductionItemCalculation } from '../../../features/calculator/types'
import { generateCalculatorPdf } from './index'

function report() {
  const item = {
    id: 'p1', mode: 'production' as const, name: 'Bolso', currency: 'CUP' as const,
    quantity: 1, directCost: new Decimal(10), laborCost: ZERO, operatingCost: ZERO,
    expensesAmount: ZERO, totalUnitCost: new Decimal(10), totalCost: new Decimal(10),
    totalHours: ZERO, breakEvenPrice: new Decimal(10), suggestedSalePrice: new Decimal(15),
    salePrice: new Decimal(15), unitProfit: new Decimal(5), totalRevenue: new Decimal(15),
    totalProfit: new Decimal(5), marginPercent: ZERO, markupPercent: new Decimal(50),
    effectiveHourlyRate: ZERO, salePriceUsd: new Decimal('0.15'), totalProfitUsd: new Decimal('0.05'),
    totalCostUsd: new Decimal('0.10'), belowCost: false, materials: [], materialsCost: new Decimal(10), additionalCosts: ZERO, capacityWarning: false,
  } as ProductionItemCalculation
  const session: SessionCalculation<ProductionItemCalculation> = {
    items: [item], invalidIds: [], errors: {},
    summary: {
      directCost: new Decimal(10), materialsCost: new Decimal(10), additionalCosts: ZERO,
      laborCost: ZERO, operatingCost: ZERO, expensesAmount: ZERO, totalCost: new Decimal(10),
      totalHours: ZERO, weightedEffectiveHourlyRate: ZERO, totalRevenue: new Decimal(15),
      totalProfit: new Decimal(5), totalRevenueUsd: new Decimal('0.15'), totalProfitUsd: new Decimal('0.05'), totalCostUsd: new Decimal('0.10'),
    },
    singleCurrency: 'CUP', isValid: true, invalidCount: 0, isDownloadable: true,
  }
  return { mode: 'production' as const, generatedAt: new Date('2026-11-27T00:00:00.000Z'), session }
}

describe('generateCalculatorPdf producción', () => {
  it('genera un informe con resumen de costes', async () => {
    const bytes = await generateCalculatorPdf(report())
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  })
})
