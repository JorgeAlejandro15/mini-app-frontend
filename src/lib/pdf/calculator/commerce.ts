import { renderPdf } from './layout'
import type { CalculatorReport } from './types'

export function renderCommercePdf(
  report: Extract<CalculatorReport, { mode: 'commerce' }>,
): Promise<Uint8Array> {
  return renderPdf(report, [])
}
