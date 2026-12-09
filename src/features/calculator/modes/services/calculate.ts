import { ZERO, tryParseDecimal } from '../../../../lib/money/decimal'
import { calculatePricing, prorateOperatingCost } from '../../lib/pricing'
import { validateBaseItem } from '../../lib/session'
import type {
  CostLine,
  ServiceItemCalculation,
  ServiceItemInput,
  ValidationErrors,
} from '../../types'

function value(raw: string) {
  return tryParseDecimal(raw.trim())
}

function validateDirectCosts(lines: CostLine[], errors: ValidationErrors): void {
  for (const line of lines) {
    const name = line.name.trim()
    const amountRaw = line.amount.trim()
    if (!name && !amountRaw) continue
    const amount = value(amountRaw)
    if (!amount) {
      errors[`directCosts.${line.id}.amount`] = 'Escribe un importe o elimina la línea.'
    } else if (amount.isNegative()) {
      errors[`directCosts.${line.id}.amount`] = 'El importe no puede ser negativo.'
    }
  }
}

export function validateServiceItem(input: ServiceItemInput): ValidationErrors {
  const errors: ValidationErrors = {}
  validateBaseItem(input, errors)
  validateDirectCosts(input.directCosts, errors)

  const hours = value(input.hours) ?? ZERO
  if (!hours.gt(ZERO)) errors.hours = 'Las horas estimadas deben ser mayores que cero.'
  const rate = value(input.hourlyRate)
  if (!rate) errors.hourlyRate = 'Introduce la tarifa por hora.'
  else if (rate.isNegative()) errors.hourlyRate = 'La tarifa no puede ser negativa.'

  const fixedRaw = input.operating.monthlyFixedCosts.trim()
  const billableRaw = input.operating.monthlyBillableHours.trim()
  if (fixedRaw || billableRaw) {
    const fixed = value(fixedRaw)
    const billable = value(billableRaw)
    if (!fixed) {
      errors['operating.monthlyFixedCosts'] = billableRaw
        ? 'Rellena también los gastos fijos mensuales.'
        : 'Escribe un número en los gastos fijos mensuales.'
    } else if (fixed.isNegative()) {
      errors['operating.monthlyFixedCosts'] = 'Los gastos fijos no pueden ser negativos.'
    }
    if (!billable) {
      errors['operating.monthlyBillableHours'] = fixedRaw
        ? 'Rellena también las horas facturables al mes.'
        : 'Escribe un número mayor que cero en las horas facturables.'
    } else if (!billable.gt(ZERO)) {
      errors['operating.monthlyBillableHours'] = 'Las horas facturables deben ser mayores que cero.'
    }
  }

  return errors
}

export function calculateServiceItem(input: ServiceItemInput): ServiceItemCalculation {
  const hours = value(input.hours) ?? ZERO
  const laborCost = hours.times(value(input.hourlyRate) ?? ZERO)
  const directCosts = input.directCosts.reduce(
    (sum, line) => sum.plus(value(line.amount) ?? ZERO),
    ZERO,
  )
  const operatingCost = prorateOperatingCost(
    input.operating.monthlyFixedCosts,
    input.operating.monthlyBillableHours,
    hours,
  )
  const quantity = value(input.quantity)?.toNumber() ?? 1
  const pricing = calculatePricing({
    directCost: directCosts,
    laborCost,
    operatingCost,
    hoursPerUnit: hours,
    expensePercent: input.expensePercent,
    marginPercent: input.marginPercent,
    quantity,
    currency: input.currency,
    usdRate: input.usdRate,
    rounding: input.rounding,
  })
  const billable = value(input.operating.monthlyBillableHours) ?? ZERO

  return {
    id: input.id,
    mode: 'services',
    name: input.name.trim() || 'Servicio',
    currency: input.currency,
    quantity,
    directCosts,
    capacityWarning: billable.gt(ZERO) && pricing.totalHours.gt(billable),
    ...pricing,
  }
}
