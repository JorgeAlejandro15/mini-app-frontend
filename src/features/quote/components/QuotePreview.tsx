import { Eye } from 'lucide-react'
import { formatMoney, formatMoneyWithCode } from '../../../lib/money/format'
import {
  businessName,
  canIncludeUsd,
  cleanConditions,
  clientHeading,
  clientLines,
  quoteRows,
  sellerLines,
  usdEquivalent,
} from '../lib/document'
import type { Quote, QuoteCalculation } from '../types'

interface QuotePreviewProps {
  quote: Quote
  calculation: QuoteCalculation
  omittedCount: number
  includeUsd?: boolean
  onIncludeUsdChange?: (value: boolean) => void
  onEditProducts?: () => void
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-xs text-muted">{label}</span>
      <span className="tabular text-[0.9375rem] font-medium text-ink">{value}</span>
    </div>
  )
}

export function QuotePreview({
  quote,
  calculation,
  omittedCount,
  includeUsd = false,
  onIncludeUsdChange,
  onEditProducts,
}: QuotePreviewProps) {
  const currency = calculation.currency
  const client = clientLines(quote)
  const heading = clientHeading(quote)
  const headingCount = [quote.client.company, quote.client.name].filter((value) => value.trim()).length
  const clientDetail = client.slice(headingCount).join(' · ')
  const sellerDetail = sellerLines(quote).join(' · ')
  const conditions = cleanConditions(quote)
  const showUsdOption = canIncludeUsd(quote)
  const equivalent = showUsdOption && includeUsd ? usdEquivalent(quote, calculation) : null
  const money = (value: typeof calculation.total) => formatMoney(value, currency)
  const empty = calculation.lines.length === 0

  return (
    <section className="app-gutter flex flex-col gap-3" aria-label="Vista previa de la cotización">
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <Eye size={17} strokeWidth={2} className="text-brand" aria-hidden="true" />
        Vista previa
      </h2>

      <div className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">
              {businessName(quote, 'Tu negocio')}
            </p>
            <p className="text-xs tracking-wider text-muted uppercase">Cotización</p>
            {sellerDetail ? (
              <p className="mt-1 text-xs text-muted wrap-break-word wrap:anywhere">{sellerDetail}</p>
            ) : null}
          </div>
          <span className="rounded-md bg-brand-soft px-2 py-1 text-xs font-semibold text-brand">
            {currency}
          </span>
        </div>

        {empty ? (
          <div className="flex flex-col gap-2 py-3 text-[0.9375rem] leading-relaxed text-muted">
            <p>
              {quote.items.length > 0
                ? 'Completa los datos del producto para ver el documento.'
                : 'Aún no hay productos.'}
            </p>
            <button
              type="button"
              onClick={onEditProducts}
              className="inline-flex min-h-12 w-fit items-center font-semibold text-brand underline"
            >
              Completar producto
            </button>
          </div>
        ) : (
          <>
            {client.length > 0 ? (
              <div className="flex flex-col gap-0.5 border-b border-line py-2.5 text-[0.9375rem] text-muted wrap-break-word wrap:anywhere">
                {heading ? <p>Para: {heading}</p> : null}
                {clientDetail ? <p>{clientDetail}</p> : null}
              </div>
            ) : null}

            <div className="flex flex-col divide-y divide-line">
              {calculation.lines.map((line) => (
                <div key={line.id} className="flex items-start justify-between gap-3 py-2.5">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[0.9375rem] text-ink">
                      {line.quantity} × {line.description || 'Producto'}
                    </span>
                    <span className="tabular text-xs text-muted">{money(line.unitPrice)} / u</span>
                  </span>
                  <span className="tabular shrink-0 text-[0.9375rem] font-medium text-ink">
                    {money(line.lineSubtotal)}
                  </span>
                </div>
              ))}
            </div>

            {omittedCount > 0 ? (
              <p role="status" className="mt-3 text-xs leading-relaxed text-muted">
                {omittedCount === 1
                  ? '1 línea incompleta no aparece en el documento.'
                  : `${omittedCount} líneas incompletas no aparecen en el documento.`}
              </p>
            ) : null}

            <div className="mt-3 divide-y divide-line border-t-2 border-line pt-2">
              {quoteRows(calculation).filter((row) => row.label !== 'Total').map((row) => (
                <Row
                  key={row.label}
                  label={row.label}
                  value={row.label === 'Descuento' ? `-${money(row.value)}` : money(row.value)}
                />
              ))}
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-positive-soft px-3 py-3">
              <span className="text-xs font-semibold text-positive-ink">Total</span>
              <span className="tabular text-lg font-bold text-positive-ink">{money(calculation.total)}</span>
            </div>

            {equivalent ? (
              <p className="mt-1 text-right text-xs tabular text-muted">
                Equivalente: {formatMoneyWithCode(equivalent, 'USD')}
              </p>
            ) : null}

            {showUsdOption ? (
              <label className="mt-2 flex min-h-12 items-center gap-2 text-xs text-ink">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-brand"
                  checked={includeUsd}
                  onChange={(event) => onIncludeUsdChange?.(event.target.checked)}
                />
                Incluir equivalente en USD al compartir
              </label>
            ) : null}

            {conditions ? (
              <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted">
                Condiciones: {conditions}
              </p>
            ) : null}
          </>
        )}
      </div>
    </section>
  )
}
