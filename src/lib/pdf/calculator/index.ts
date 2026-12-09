import { renderCommercePdf } from './commerce'
import { renderProductionPdf } from './production'
import { renderServicesPdf } from './services'
import type { CalculatorReport } from './types'

export type { CalculatorReport } from './types'
export {
  PDF_FILE_NAMES,
  formatReportDate,
  reportTitle,
  sanitizeReportText,
} from './layout'

export function generateCalculatorPdf(report: CalculatorReport): Promise<Uint8Array> {
  switch (report.mode) {
    case 'commerce':
      return renderCommercePdf(report)
    case 'production':
      return renderProductionPdf(report)
    case 'services':
      return renderServicesPdf(report)
  }
}
