import { ZERO, tryParseDecimal } from '../../../../lib/money/decimal'
import { calculatePricing } from '../../lib/pricing'
import { validateBaseItem } from '../../lib/session'
import type { CommerceItemCalculation, CommerceItemInput, ValidationErrors } from '../../types'

function amount(raw: string): ReturnType<typeof tryParseDecimal> {
  return tryParseDecimal(raw.trim())
}

export function validateCommerceItem(input: CommerceItemInput): ValidationErrors {
  const errors: ValidationErrors = {}
  validateBaseItem(input, errors)

  const fields = [
    ['unitCost', 'el coste', false],
    ['transport', 'el transporte', true],
    ['packaging', 'el embalaje', true],
    ['otherCosts', 'los otros costes', true],
  ] as const

  for (const [field, label, allowEmpty] of fields) {
    const raw = input[field].trim()
    if (!raw && allowEmpty) continue
    const value = !raw ? null : amount(raw)
    if (!value) {
      errors[field] = raw ? `${label.charAt(0).toUpperCase()}${label.slice(1)} no es válido.` : `Introduce ${label}.`
    } else if (value.isNegative()) {
      errors[field] = `${label.charAt(0).toUpperCase()}${label.slice(1)} no puede ser negativo.`
    }
  }

  return errors
}

export function calculateCommerceItem(input: CommerceItemInput): CommerceItemCalculation {
  const directCost = [input.unitCost, input.transport, input.packaging, input.otherCosts]
    .reduce((sum, raw) => sum.plus(amount(raw) ?? ZERO), ZERO)
  const quantity = amount(input.quantity)?.toNumber() ?? 1
  const pricing = calculatePricing({
    directCost,
    laborCost: ZERO,
    operatingCost: ZERO,
    hoursPerUnit: ZERO,
    expensePercent: input.expensePercent,
    marginPercent: input.marginPercent,
    quantity,
    currency: input.currency,
    usdRate: input.usdRate,
    rounding: input.rounding,
  })

  return {
    id: input.id,
    mode: 'commerce',
    name: input.name.trim(),
    currency: input.currency,
    quantity,
    ...pricing,
  }
}
