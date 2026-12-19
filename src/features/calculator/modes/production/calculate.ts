import { ONE, ZERO, tryParseDecimal } from '../../../../lib/money/decimal'
import { calculatePricing, prorateOperatingCost } from '../../lib/pricing'
import { validateBaseItem } from '../../lib/session'
import type {
  CalculatorMaterialLine,
  CostLine,
  MaterialLine,
  ProductionItemCalculation,
  ProductionItemInput,
  ValidationErrors,
} from '../../types'

function value(raw: string) {
  return tryParseDecimal(raw.trim())
}

function validateMaterials(lines: MaterialLine[], errors: ValidationErrors): void {
  for (const line of lines) {
    const name = line.name.trim()
    const priceRaw = line.unitPrice.trim()
    const quantityRaw = line.quantity.trim()
    if (!name && !priceRaw && !quantityRaw) continue

    const price = value(priceRaw)
    const quantity = value(quantityRaw)
    if (!price) {
      errors[`materials.${line.id}.unitPrice`] = 'Escribe un precio o elimina la línea.'
    } else if (price.isNegative()) {
      errors[`materials.${line.id}.unitPrice`] = 'El precio del material no puede ser negativo.'
    }
    if (!quantity || !quantity.gt(ZERO)) {
      errors[`materials.${line.id}.quantity`] = 'La cantidad debe ser mayor que cero.'
    }
  }
}

function validateCostLines(
  lines: CostLine[],
  list: 'additionalCosts' | 'directCosts',
  errors: ValidationErrors,
): void {
  for (const line of lines) {
    const name = line.name.trim()
    const amountRaw = line.amount.trim()
    if (!name && !amountRaw) continue
    const amount = value(amountRaw)
    if (!amount) {
      errors[`${list}.${line.id}.amount`] = 'Escribe un importe o elimina la línea.'
    } else if (amount.isNegative()) {
      errors[`${list}.${line.id}.amount`] = 'El importe no puede ser negativo.'
    }
  }
}

function validateOperating(input: ProductionItemInput, errors: ValidationErrors): void {
  const fixedRaw = input.operating.monthlyFixedCosts.trim()
  const billableRaw = input.operating.monthlyBillableHours.trim()
  if (!fixedRaw && !billableRaw) return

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

export function validateProductionItem(input: ProductionItemInput): ValidationErrors {
  const errors: ValidationErrors = {}
  validateBaseItem(input, errors)
  validateMaterials(input.materials, errors)
  validateCostLines(input.additionalCosts, 'additionalCosts', errors)
  validateOperating(input, errors)

  const hours = value(input.hours)
  if (!hours) errors.hours = 'Introduce las horas por unidad.'
  else if (hours.isNegative()) errors.hours = 'Las horas no pueden ser negativas.'

  if (input.laborMode === 'hourly') {
    const rate = value(input.hourlyRate)
    if (!rate) errors.hourlyRate = 'Introduce el valor de tu hora.'
    else if (rate.isNegative()) errors.hourlyRate = 'La tarifa no puede ser negativa.'
  } else {
    const fixed = value(input.fixedLabor)
    if (!fixed) errors.fixedLabor = 'Introduce el monto fijo por unidad.'
    else if (fixed.isNegative()) errors.fixedLabor = 'El monto no puede ser negativo.'
  }

  return errors
}

export function capacityWarningText(): string {
  return 'Este trabajo supera tu capacidad mensual; revisa los gastos fijos o las horas facturables.'
}

export function calculateProductionItem(input: ProductionItemInput): ProductionItemCalculation {
  const productQuantity = value(input.quantity) ?? ONE
  const materials: CalculatorMaterialLine[] = []
  for (const line of input.materials) {
    const name = line.name.trim()
    const priceRaw = line.unitPrice.trim()
    const quantityRaw = line.quantity.trim()
    if (!name && !priceRaw && !quantityRaw) continue
    const unitPrice = value(priceRaw) ?? ZERO
    const quantity = value(quantityRaw) ?? ZERO
    materials.push({
      name: name || 'Material',
      quantity,
      unitPrice,
      lineCost: unitPrice.times(quantity).times(productQuantity),
    })
  }
  const materialsCost = input.materials.reduce(
    (sum, line) => sum.plus((value(line.unitPrice) ?? ZERO).times(value(line.quantity) ?? ZERO)),
    ZERO,
  )
  const additionalCosts = input.additionalCosts.reduce(
    (sum, line) => sum.plus(value(line.amount) ?? ZERO),
    ZERO,
  )
  const hours = value(input.hours) ?? ZERO
  const laborCost = input.laborMode === 'hourly'
    ? hours.times(value(input.hourlyRate) ?? ZERO)
    : (value(input.fixedLabor) ?? ZERO)
  const operatingCost = prorateOperatingCost(
    input.operating.monthlyFixedCosts,
    input.operating.monthlyBillableHours,
    hours,
  )
  const quantity = value(input.quantity)?.toNumber() ?? 1
  const pricing = calculatePricing({
    directCost: materialsCost.plus(additionalCosts),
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
    mode: 'production',
    name: input.name.trim() || 'Material',
    currency: input.currency,
    quantity,
    materials,
    materialsCost,
    additionalCosts,
    capacityWarning: billable.gt(ZERO) && pricing.totalHours.gt(billable),
    ...pricing,
  }
}
