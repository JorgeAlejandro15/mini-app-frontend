import { formatMoney } from '../../money/format'
import { renderPdf } from './layout'
import type { CalculatorReport, SummaryRow } from './types'

export function renderProductionPdf(
  report: Extract<CalculatorReport, { mode: 'production' }>,
): Promise<Uint8Array> {
  const { summary } = report.session
  const mixed = !report.session.singleCurrency
  const currency = mixed ? 'USD' : report.session.singleCurrency!
  const rows: SummaryRow[] = mixed
    ? [
        { label: 'Coste total (USD)', value: formatMoney(summary.totalCostUsd, 'USD') },
        { label: 'Horas totales', value: summary.totalHours.toString() },
        { label: 'Tarifa efectiva', value: `${formatMoney(summary.weightedEffectiveHourlyRate, 'USD')}/h` },
      ]
    : [
        { label: 'Materiales', value: formatMoney(summary.materialsCost, currency) },
        { label: 'Costes adicionales', value: formatMoney(summary.additionalCosts, currency) },
        { label: 'Mano de obra', value: formatMoney(summary.laborCost, currency) },
        { label: 'Gastos operativos', value: formatMoney(summary.operatingCost, currency) },
        { label: 'Gastos porcentuales', value: formatMoney(summary.expensesAmount, currency) },
        { label: 'Coste total', value: formatMoney(summary.totalCost, currency) },
        { label: 'Horas totales', value: summary.totalHours.toString() },
        { label: 'Tarifa efectiva', value: `${formatMoney(summary.weightedEffectiveHourlyRate, currency)}/h` },
      ]
  return renderPdf(report, rows)
}
