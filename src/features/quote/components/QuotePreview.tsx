import { Eye } from 'lucide-react'
import { formatMoneyWithCode } from '../../../lib/money/format'
import type { Quote, QuoteCalculation } from '../types'

interface QuotePreviewProps {
  quote: Quote
  calculation: QuoteCalculation
  omittedCount: number
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5 text-xs">
      <span className="text-muted">{label}</span>
      <span className="tabular font-medium text-ink">{value}</span>
    </div>
  )
}

export function QuotePreview({ quote, calculation, omittedCount }: QuotePreviewProps) {
  const currency = calculation.currency
  const clientLabel = [quote.client.company, quote.client.name].filter(Boolean).join(' · ')
  const clientDetail = [quote.client.address, quote.client.email].filter(Boolean).join(' · ')
  const sellerDetail = [
    quote.seller.name,
    quote.seller.address,
    quote.seller.phone,
    quote.seller.email,
  ]
    .filter(Boolean)
    .join(' · ')
  const money = (value: typeof calculation.total) => formatMoneyWithCode(value, currency)

  return (
    <section className="app-gutter flex flex-col gap-3" aria-label="Vista previa de la cotización">
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <Eye size={17} strokeWidth={2} className="text-brand" aria-hidden="true" />
        Vista previa
      </h2>

      <div className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-ink">
              {quote.seller.businessName || 'Tu negocio'}
            </p>
            <p className="text-xs tracking-wider text-muted uppercase">Cotización</p>
            {sellerDetail ? <p className="mt-1 text-xs text-muted">{sellerDetail}</p> : null}
          </div>
          <span className="rounded-md bg-brand px-2 py-1 text-xs font-semibold text-brand-ink">
            {currency}
          </span>
        </div>

        {clientLabel ? (
          <div className="flex flex-col gap-0.5 border-b border-line py-2.5 text-xs text-muted">
            <p>Para: {clientLabel}</p>
            {clientDetail ? <p>{clientDetail}</p> : null}
          </div>
        ) : null}

        <div className="flex flex-col divide-y divide-line">
          {calculation.lines.length === 0 ? (
            <div className="flex flex-col gap-2 py-3 text-xs leading-relaxed text-muted">
              <p>
                {quote.items.length > 0
                  ? 'Completa los datos del producto para ver el documento.'
                  : 'Aún no hay productos.'}
              </p>
              <a
                href="#productos"
                className="inline-flex min-h-12 w-fit items-center font-semibold text-brand underline"
              >
                Añadir producto
              </a>
            </div>
          ) : (
            calculation.lines.map((line) => (
              <div key={line.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-ink">
                    {line.quantity} × {line.description || 'Producto'}
                  </span>
                  <span className="tabular text-muted">{money(line.unitPrice)} / u</span>
                </span>
                <span className="tabular shrink-0 font-medium text-ink">
                  {money(line.lineSubtotal)}
                </span>
              </div>
            ))
          )}
        </div>

        {omittedCount > 0 ? (
          <p role="status" className="mt-3 text-xs leading-relaxed text-muted">
            {omittedCount === 1
              ? '1 línea incompleta no aparece en el documento.'
              : `${omittedCount} líneas incompletas no aparecen en el documento.`}
          </p>
        ) : null}

        <div className="mt-3 divide-y divide-line border-t-2 border-line pt-2">
          <Row label="Subtotal" value={money(calculation.subtotal)} />
          <Row label="Descuento" value={`-${money(calculation.discountAmount)}`} />
          <Row label="Transporte" value={money(calculation.transport)} />
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-xs font-semibold text-positive-ink">Total</span>
          <span className="tabular text-lg font-bold text-positive-ink">{money(calculation.total)}</span>
        </div>

        {quote.conditions.trim() ? (
          <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-muted">
            Condiciones: {quote.conditions}
          </p>
        ) : null}
      </div>
    </section>
  )
}
