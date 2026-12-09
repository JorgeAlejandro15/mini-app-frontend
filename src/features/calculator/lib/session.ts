import { Decimal, HUNDRED, ONE, ZERO, safeDivide, tryParseDecimal } from '../../../lib/money/decimal'
import type { CurrencyCode } from '../../../lib/money/currency'
import { MAX_QUANTITY } from '../constants'
import type {
  BaseItemCalculation,
  BaseItemInput,
  SessionCalculation,
  ValidationErrors,
} from '../types'
import { resolveUsdRate } from './pricing'

interface AmountOptions {
  label: string
  allowEmpty?: boolean
  min?: Decimal
  max?: Decimal
  integer?: boolean
}

function readAmount(
  raw: string,
  errors: ValidationErrors,
  path: string,
  options: AmountOptions,
): Decimal {
  const text = raw.trim()
  if (!text) {
    if (options.allowEmpty) return ZERO
    errors[path] = `Introduce ${options.label}.`
    return ZERO
  }

  const value = tryParseDecimal(text)
  if (!value) {
    errors[path] = `${options.label.charAt(0).toUpperCase()}${options.label.slice(1)} no es válido.`
    return ZERO
  }
  let integerError = false
  if (options.integer && !value.isInteger()) {
    errors[path] = `${options.label.charAt(0).toUpperCase()}${options.label.slice(1)} debe ser entero.`
    integerError = true
  }
  if (options.min && value.lt(options.min) && !integerError) {
    errors[path] = options.min.isZero()
      ? `${options.label.charAt(0).toUpperCase()}${options.label.slice(1)} no puede ser negativo.`
      : `${options.label.charAt(0).toUpperCase()}${options.label.slice(1)} debe ser al menos ${options.min.toString()}.`
  }
  if (options.max && value.gt(options.max) && !integerError) {
    errors[path] = `${options.label.charAt(0).toUpperCase()}${options.label.slice(1)} no puede superar ${options.max.toString()}.`
  }
  return value
}

export function validateBaseItem(input: BaseItemInput, errors: ValidationErrors): void {
  if (!input.name.trim()) {
    errors.name = 'Escribe un nombre para el producto.'
  }

  readAmount(input.quantity, errors, 'quantity', {
    label: 'la cantidad',
    min: ONE,
    max: new Decimal(MAX_QUANTITY),
    integer: true,
  })
  const margin = readAmount(input.marginPercent, errors, 'marginPercent', {
    label: 'el margen',
    min: ZERO,
    max: new Decimal('99.99'),
  })
  if (margin.gte(HUNDRED)) {
    errors.marginPercent = 'El margen debe ser menor que 100 %.'
  }
  readAmount(input.expensePercent, errors, 'expensePercent', {
    label: 'los gastos porcentuales',
    allowEmpty: true,
    min: ZERO,
  })

  const rawRate = tryParseDecimal(input.usdRate)
  if (input.currency === 'USD') {
    if (!rawRate || !rawRate.equals(ONE)) {
      errors.usdRate = 'La tasa debe ser 1 cuando la moneda es USD.'
    }
  } else if (!rawRate || !rawRate.gt(ZERO)) {
    errors.usdRate = 'Introduce una tasa de conversión válida.'
  } else {
    resolveUsdRate(input.currency, input.usdRate)
  }
}

export function calculateSession<
  TInput extends BaseItemInput,
  TCalculation extends BaseItemCalculation,
>(
  items: TInput[],
  calculateItem: (input: TInput) => TCalculation,
  validateItem: (input: TInput) => ValidationErrors,
): SessionCalculation<TCalculation> {
  const errors: Record<string, ValidationErrors> = {}
  const calculated: TCalculation[] = []
  const invalidIds: string[] = []

  let directCost = ZERO
  let materialsCost = ZERO
  let additionalCosts = ZERO
  let laborCost = ZERO
  let operatingCost = ZERO
  let expensesAmount = ZERO
  let totalCost = ZERO
  let totalHours = ZERO
  let totalRevenue = ZERO
  let totalProfit = ZERO
  let totalRevenueUsd = ZERO
  let totalProfitUsd = ZERO
  let totalCostUsd = ZERO
  let singleCurrency: CurrencyCode | null = null
  let currencyInitialized = false

  for (const item of items) {
    const itemErrors = validateItem(item)
    if (Object.keys(itemErrors).length > 0) {
      errors[item.id] = itemErrors
      invalidIds.push(item.id)
      continue
    }

    if (!currencyInitialized) {
      singleCurrency = item.currency
      currencyInitialized = true
    } else if (singleCurrency !== item.currency) {
      singleCurrency = null
    }

    const result = calculateItem(item)
    const extras = result as BaseItemCalculation & {
      materialsCost?: Decimal
      additionalCosts?: Decimal
    }
    calculated.push(result)
    const quantity = new Decimal(result.quantity)
    directCost = directCost.plus(result.directCost.times(quantity))
    materialsCost = materialsCost.plus((extras.materialsCost ?? ZERO).times(quantity))
    additionalCosts = additionalCosts.plus((extras.additionalCosts ?? ZERO).times(quantity))
    laborCost = laborCost.plus(result.laborCost.times(quantity))
    operatingCost = operatingCost.plus(result.operatingCost.times(quantity))
    expensesAmount = expensesAmount.plus(result.expensesAmount.times(quantity))
    totalCost = totalCost.plus(result.totalCost)
    totalHours = totalHours.plus(result.totalHours)
    totalRevenue = totalRevenue.plus(result.totalRevenue)
    totalProfit = totalProfit.plus(result.totalProfit)
    totalRevenueUsd = totalRevenueUsd.plus(result.salePriceUsd.times(result.quantity))
    totalProfitUsd = totalProfitUsd.plus(result.totalProfitUsd)
    totalCostUsd = totalCostUsd.plus(result.totalCostUsd)
  }

  const isValid = invalidIds.length === 0

  return {
    items: calculated,
    invalidIds,
    firstInvalidId: invalidIds[0],
    errors,
    summary: {
      directCost,
      materialsCost,
      additionalCosts,
      laborCost,
      operatingCost,
      expensesAmount,
      totalCost,
      totalHours,
      weightedEffectiveHourlyRate: safeDivide(
        singleCurrency ? totalRevenue : totalRevenueUsd,
        totalHours,
      ),
      totalRevenue,
      totalProfit,
      totalRevenueUsd,
      totalProfitUsd,
      totalCostUsd,
    },
    singleCurrency,
    isValid,
    invalidCount: invalidIds.length,
    isDownloadable: calculated.length > 0 && isValid,
  }
}
