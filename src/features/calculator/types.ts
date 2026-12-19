import type { Decimal } from '../../lib/money/decimal'
import type { CurrencyCode } from '../../lib/money/currency'

export type CalculatorMode = 'commerce' | 'production' | 'services'
export type LaborMode = 'hourly' | 'fixed'
export type RoundingMode = 'none' | 'down' | 'up'
export type PriceStatus = 'loading' | 'ready' | 'error'

export interface MaterialLine {
  id: string
  name: string
  unitPrice: string
  quantity: string
}

/** Línea de material ya calculada: la consume el informe PDF de Producción. `lineCost` incluye la cantidad del producto. */
export interface CalculatorMaterialLine {
  name: string
  quantity: Decimal
  unitPrice: Decimal
  lineCost: Decimal
}

export interface CostLine {
  id: string
  name: string
  amount: string
}

export interface OperatingExpensesInput {
  monthlyFixedCosts: string
  monthlyBillableHours: string
}

/** Los importes se guardan como texto para no perder precisión al editar. */
export interface BaseItemInput {
  id: string
  mode: CalculatorMode
  name: string
  quantity: string
  currency: CurrencyCode
  usdRate: string
  marginPercent: string
  expensePercent: string
  rounding?: RoundingMode
}

export interface CommerceItemInput extends BaseItemInput {
  mode: 'commerce'
  unitCost: string
  transport: string
  packaging: string
  otherCosts: string
}

export interface ProductionItemInput extends BaseItemInput {
  mode: 'production'
  materials: MaterialLine[]
  hours: string
  laborMode: LaborMode
  hourlyRate: string
  fixedLabor: string
  additionalCosts: CostLine[]
  operating: OperatingExpensesInput
}

export interface ServiceItemInput extends BaseItemInput {
  mode: 'services'
  hours: string
  hourlyRate: string
  directCosts: CostLine[]
  operating: OperatingExpensesInput
}

export type CalculatorItemInput =
  | CommerceItemInput
  | ProductionItemInput
  | ServiceItemInput

/**
 * Los importes de coste son por unidad; `totalCost`, `totalCostUsd`,
 * `totalHours`, `totalRevenue`, `totalProfit` y `totalProfitUsd` ya incluyen
 * `quantity`.
 */
export interface BaseItemCalculation {
  id: string
  mode: CalculatorMode
  name: string
  currency: CurrencyCode
  quantity: number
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

export interface CommerceItemCalculation extends BaseItemCalculation {
  mode: 'commerce'
}

export interface ProductionItemCalculation extends BaseItemCalculation {
  mode: 'production'
  materials: CalculatorMaterialLine[]
  materialsCost: Decimal
  additionalCosts: Decimal
  capacityWarning: boolean
}

export interface ServiceItemCalculation extends BaseItemCalculation {
  mode: 'services'
  directCosts: Decimal
  capacityWarning: boolean
}

/** Rutas estables por id de línea: `materials.<lineId>.name`. */
export type ValidationErrors = Record<string, string>

export type Touched = Record<string, boolean>

/** Contrato único para los totales de sesión y el PDF. */
export interface ModeSummary {
  directCost: Decimal
  materialsCost: Decimal
  additionalCosts: Decimal
  laborCost: Decimal
  operatingCost: Decimal
  expensesAmount: Decimal
  totalCost: Decimal
  totalHours: Decimal
  weightedEffectiveHourlyRate: Decimal
  totalRevenue: Decimal
  totalProfit: Decimal
  totalRevenueUsd: Decimal
  totalProfitUsd: Decimal
  totalCostUsd: Decimal
}

export interface SessionCalculation<T extends BaseItemCalculation> {
  items: T[]
  invalidIds: string[]
  firstInvalidId?: string
  errors: Record<string, ValidationErrors>
  summary: ModeSummary
  singleCurrency: CurrencyCode | null
  isValid: boolean
  invalidCount: number
  isDownloadable: boolean
}
