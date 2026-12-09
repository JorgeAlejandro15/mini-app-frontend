import { Decimal, HUNDRED, ONE, ZERO, safeDivide, tryParseDecimal } from '../../../lib/money/decimal'
import type { CurrencyCode } from '../../../lib/money/currency'
import type { RoundingMode } from '../types'

export interface PricingInput {
  directCost: Decimal
  laborCost: Decimal
  operatingCost: Decimal
  hoursPerUnit: Decimal
  expensePercent: string
  marginPercent: string
  quantity: string | number
  currency: CurrencyCode
  usdRate: string
  rounding: RoundingMode | undefined
}

export interface PricingResult {
  directCost: Decimal
  laborCost: Decimal
  operatingCost: Decimal
  expensesAmount: Decimal
  totalUnitCost: Decimal
  totalCost: Decimal
  totalHours: Decimal
  breakEvenPrice: Decimal
  suggestedSalePrice: Decimal
  salePrice: Decimal
  unitProfit: Decimal
  totalRevenue: Decimal
  totalProfit: Decimal
  marginPercent: Decimal
  markupPercent: Decimal
  effectiveHourlyRate: Decimal
  salePriceUsd: Decimal
  totalProfitUsd: Decimal
  totalCostUsd: Decimal
  belowCost: boolean
}

export function resolveUsdRate(currency: CurrencyCode, rawRate: string): Decimal {
  if (currency === 'USD') return ONE
  const rate = tryParseDecimal(rawRate)
  return rate && rate.gt(ZERO) ? rate : ONE
}

export function roundSalePrice(price: Decimal, mode: RoundingMode | undefined): Decimal {
  if (price.isZero()) return ZERO
  if (mode === 'down') {
    const floored = price.floor()
    return floored.lt(ONE) ? ONE : floored
  }
  if (mode === 'up') {
    const ceiled = price.ceil()
    return ceiled.lt(ONE) ? ONE : ceiled
  }
  return price
}

export function prorateOperatingCost(
  monthlyFixedCosts: string,
  monthlyBillableHours: string,
  hoursPerUnit: Decimal,
): Decimal {
  const fixed = tryParseDecimal(monthlyFixedCosts) ?? ZERO
  const billable = tryParseDecimal(monthlyBillableHours) ?? ZERO
  return safeDivide(fixed, billable).times(hoursPerUnit)
}

export function calculateEffectiveHourlyRate(salePrice: Decimal, hoursPerUnit: Decimal): Decimal {
  return safeDivide(salePrice, hoursPerUnit)
}

export function calculatePricing(input: PricingInput): PricingResult {
  const subtotal = input.directCost.plus(input.laborCost).plus(input.operatingCost)
  const expensePercent = tryParseDecimal(input.expensePercent) ?? ZERO
  const marginPercent = tryParseDecimal(input.marginPercent) ?? ZERO
  const expensesAmount = subtotal.times(expensePercent).div(HUNDRED)
  const totalUnitCost = subtotal.plus(expensesAmount)

  const denominator = ONE.minus(marginPercent.div(HUNDRED))
  const suggestedSalePrice = denominator.gt(0) ? totalUnitCost.div(denominator) : ZERO
  const salePrice = roundSalePrice(suggestedSalePrice, input.rounding)

  const quantity = tryParseDecimal(input.quantity)?.toNumber() ?? 1
  const totalCost = totalUnitCost.times(quantity)
  const totalHours = input.hoursPerUnit.times(quantity)
  const unitProfit = salePrice.minus(totalUnitCost)
  const totalRevenue = salePrice.times(quantity)
  const totalProfit = unitProfit.times(quantity)
  const rate = resolveUsdRate(input.currency, input.usdRate)
  const totalCostUsd = totalCost.div(rate)

  return {
    directCost: input.directCost,
    laborCost: input.laborCost,
    operatingCost: input.operatingCost,
    expensesAmount,
    totalUnitCost,
    totalCost,
    totalHours,
    breakEvenPrice: totalUnitCost,
    suggestedSalePrice,
    salePrice,
    unitProfit,
    totalRevenue,
    totalProfit,
    marginPercent: safeDivide(unitProfit, salePrice).times(HUNDRED),
    markupPercent: safeDivide(unitProfit, totalUnitCost).times(HUNDRED),
    effectiveHourlyRate: calculateEffectiveHourlyRate(salePrice, input.hoursPerUnit),
    salePriceUsd: salePrice.div(rate),
    totalProfitUsd: totalProfit.div(rate),
    totalCostUsd,
    belowCost: unitProfit.isNegative(),
  }
}
