import { formatMoney, formatMoneyWithCode } from '../../../lib/money/format'
import type { BaseItemCalculation, SessionCalculation } from '../types'

interface Props<T extends BaseItemCalculation> {
  session: SessionCalculation<T>
  noun: 'productos' | 'servicios'
}

export function SessionTotals<T extends BaseItemCalculation>({ session, noun }: Props<T>) {
  if (session.items.length <= 1) return null
  const mixed = !session.singleCurrency
  const currency = mixed ? 'USD' : session.singleCurrency!
  const money = (value: typeof session.summary.totalCost) => formatMoney(value, currency)
  const { summary } = session
  const displayedProfit = mixed ? summary.totalProfitUsd : summary.totalProfit
  const negativeProfit = displayedProfit.isNegative()

  return (
    <section className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-ink">
          Totales · {session.items.length} {noun}
        </h3>
        <span className={`tabular text-sm font-semibold ${negativeProfit ? 'text-danger' : 'text-positive-ink'}`}>
          {money(displayedProfit)}
        </span>
      </div>
      {mixed ? (
        <p className="mt-1 text-xs text-muted">Monedas mixtas: totales convertidos a USD con la tasa de cada ítem.</p>
      ) : null}
      <div className="mt-2 divide-y divide-line text-sm">
        <div className="flex justify-between gap-3 py-1">
          <span className="text-muted">Coste total</span>
          <span className="tabular text-ink">{money(mixed ? summary.totalCostUsd : summary.totalCost)}</span>
        </div>
        <div className="flex justify-between gap-3 py-1">
          <span className="text-muted">{mixed ? 'Ingresos (USD)' : 'Ingresos'}</span>
          <span className="tabular text-ink">{money(mixed ? summary.totalRevenueUsd : summary.totalRevenue)}</span>
        </div>
        <div className="flex justify-between gap-3 py-1">
          <span className="text-muted">Beneficio total</span>
          <span className={`tabular font-semibold ${negativeProfit ? 'text-danger' : 'text-ink'}`}>
            {money(displayedProfit)}
          </span>
        </div>
        {!mixed ? (
          <div className="flex justify-between gap-3 py-1">
            <span className="text-muted">Equivalente en USD</span>
            <span className="tabular text-ink">{formatMoney(summary.totalRevenueUsd, 'USD')}</span>
          </div>
        ) : null}
        {summary.totalHours.gt(0) ? (
          <div className="flex justify-between gap-3 py-1">
            <span className="text-muted">Horas totales · tarifa efectiva</span>
            <span className="tabular text-ink">
              {summary.totalHours.toString()} · {money(summary.weightedEffectiveHourlyRate)}/h
            </span>
          </div>
        ) : !mixed && (summary.materialsCost.gt(0) || summary.laborCost.gt(0)) ? (
          <div className="flex justify-between gap-3 py-1">
            <span className="text-muted">Materiales · mano de obra · gastos</span>
            <span className="tabular text-ink">
              {money(summary.materialsCost)} · {money(summary.laborCost)} · {money(summary.operatingCost)}
            </span>
          </div>
        ) : null}
      </div>
      <details className="mt-3 border-t border-line pt-2">
        <summary className="min-h-12 cursor-pointer text-xs font-medium text-brand flex items-center">
          Ver los {session.items.length} ítems
        </summary>
        <ul className="mt-2 flex flex-col gap-1">
          {session.items.map(item => (
            <li key={item.id} className="flex justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-muted">{item.name || 'Sin nombre'}</span>
              <span className="tabular text-ink">
                {mixed ? formatMoneyWithCode(item.salePrice, item.currency) : formatMoney(item.salePrice, item.currency)}
                <span className="text-muted"> u.</span>
                {' · '}
                {mixed ? formatMoneyWithCode(item.totalProfit, item.currency) : formatMoney(item.totalProfit, item.currency)}
                <span className="text-muted"> total</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
