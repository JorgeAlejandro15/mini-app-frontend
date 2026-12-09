import { formatMoney } from '../../money/format'
import { renderPdf } from './layout'
import type { CalculatorReport, SummaryRow } from './types'

export function renderServicesPdf(
  report: Extract<CalculatorReport, { mode: 'services' }>,
): Promise<Uint8Array> {
  const { summary } = report.session
  const mixed = !report.session.singleCurrency
  const currency = mixed ? 'USD' : report.session.singleCurrency!
  const rows: SummaryRow[] = mixed
    ? [
        { label: 'Horas totales', value: summary.totalHours.toString() },
        { label: 'Tarifa efectiva', value: `${formatMoney(summary.weightedEffectiveHourlyRate, 'USD')}/h` },
        { label: 'Coste total (USD)', value: formatMoney(summary.totalCostUsd, 'USD') },
      ]
    : [
        { label: 'Horas totales', value: summary.totalHours.toString() },
        { label: 'Tarifa efectiva', value: `${formatMoney(summary.weightedEffectiveHourlyRate, currency)}/h` },
        { label: 'Mano de obra', value: formatMoney(summary.laborCost, currency) },
        { label: 'Costes directos', value: formatMoney(summary.directCost, currency) },
        { label: 'Gastos operativos', value: formatMoney(summary.operatingCost, currency) },
        { label: 'Gastos porcentuales', value: formatMoney(summary.expensesAmount, currency) },
        { label: 'Coste total', value: formatMoney(summary.totalCost, currency) },
      ]
  return renderPdf(report, rows)
}
