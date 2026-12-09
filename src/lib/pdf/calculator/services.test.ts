import { describe, expect, it } from 'vitest'
import { PDFDocument } from 'pdf-lib'
import { Decimal, ZERO } from '../../../lib/money/decimal'
import type { SessionCalculation, ServiceItemCalculation } from '../../../features/calculator/types'
import { generateCalculatorPdf } from './index'

function report() {
  const item = {
    id: 's1', mode: 'services' as const, name: 'Landing', currency: 'CUP' as const,
    quantity: 1, directCost: ZERO, laborCost: new Decimal(100), operatingCost: ZERO,
    expensesAmount: ZERO, totalUnitCost: new Decimal(100), totalCost: new Decimal(100),
    totalHours: new Decimal(5), breakEvenPrice: new Decimal(100), suggestedSalePrice: new Decimal(130),
    salePrice: new Decimal(130), unitProfit: new Decimal(30), totalRevenue: new Decimal(130),
    totalProfit: new Decimal(30), marginPercent: ZERO, markupPercent: new Decimal(30),
    effectiveHourlyRate: new Decimal(26), salePriceUsd: new Decimal('1.3'), totalProfitUsd: new Decimal('0.3'),
    totalCostUsd: new Decimal('1'), belowCost: false, directCosts: ZERO, capacityWarning: false,
  } as ServiceItemCalculation
  const session: SessionCalculation<ServiceItemCalculation> = {
    items: [item], invalidIds: [], errors: {},
    summary: {
      directCost: ZERO, materialsCost: ZERO, additionalCosts: ZERO,
      laborCost: new Decimal(100), operatingCost: ZERO, expensesAmount: ZERO,
      totalCost: new Decimal(100), totalHours: new Decimal(5), weightedEffectiveHourlyRate: new Decimal(26),
      totalRevenue: new Decimal(130), totalProfit: new Decimal(30),
      totalRevenueUsd: new Decimal('1.3'), totalProfitUsd: new Decimal('0.3'), totalCostUsd: new Decimal('1'),
    },
    singleCurrency: 'CUP', isValid: true, invalidCount: 0, isDownloadable: true,
  }
  return { mode: 'services' as const, generatedAt: new Date('2026-11-27T00:00:00.000Z'), session }
}

describe('generateCalculatorPdf servicios', () => {
  it('genera un informe con resumen de horas y tarifa efectiva', async () => {
    const bytes = await generateCalculatorPdf(report())
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  })
})
