import type {
  CommerceItemCalculation,
  ProductionItemCalculation,
  ServiceItemCalculation,
  SessionCalculation,
} from '../../../features/calculator/types'

import type { CalculatorMode } from '../../../features/calculator/types'

export const PDF_FILE_NAMES: Record<CalculatorMode, string> = {
  commerce: 'informe-comercio-qvatools.pdf',
  production: 'informe-produccion-qvatools.pdf',
  services: 'informe-servicios-qvatools.pdf',
}

export type CalculatorReport =
  | { mode: 'commerce'; generatedAt: Date; session: SessionCalculation<CommerceItemCalculation> }
  | { mode: 'production'; generatedAt: Date; session: SessionCalculation<ProductionItemCalculation> }
  | { mode: 'services'; generatedAt: Date; session: SessionCalculation<ServiceItemCalculation> }

export interface SummaryRow {
  label: string
  value: string
}
