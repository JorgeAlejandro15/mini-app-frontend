import { useSyncExternalStore } from 'react'
import { Calculator, Plus, Sparkles, Store } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { tryParseDecimal } from '../../../lib/money/decimal'
import { parseDecimal } from '../../../lib/money/decimal'
import { formatMoneyWithCode } from '../../../lib/money/format'
import { getSnapshot, subscribe, type ReusableProduct } from '../../../lib/session/reusableProducts'
import { canAddQuoteItem, QUOTE_LIMIT_MESSAGE } from '../constants'
import { priceForQuote } from '../lib/calculate'
import type { Quote } from '../types'

interface ReusableProductsPickerProps {
  quote: Quote
  onAdd: (product: ReusableProduct, unitPrice: string) => void
  onEditRate?: () => void
}

export function ReusableProductsPicker({ quote, onAdd, onEditRate }: ReusableProductsPickerProps) {
  const products = useSyncExternalStore(subscribe, getSnapshot)
  const atLimit = !canAddQuoteItem(quote.items)

  if (products.length === 0) {
    return (
      <p className="flex items-start gap-2 rounded-xl border border-dashed border-line bg-surface-soft px-3.5 py-3 text-xs leading-relaxed text-muted">
        <Sparkles size={16} strokeWidth={2} className="mt-0.5 shrink-0 text-brand" aria-hidden="true" />
        Calcula un precio o publica un catálogo y vuelve aquí para añadirlo sin escribirlo de nuevo.
      </p>
    )
  }

  const priced = products.flatMap((product) => {
    const unitPrice = priceForQuote(product, quote)
    return unitPrice === null ? [] : [{ product, unitPrice }]
  })
  const omitted = products.length - priced.length
  const missingRate =
    omitted > 0 &&
    products.some((item) => item.currency !== quote.currency) &&
    !tryParseDecimal(quote.usdRate)?.isPositive()

  if (priced.length === 0) {
    return (
      <div className="flex flex-col gap-2 text-xs leading-relaxed text-muted">
        <p>
          {missingRate
            ? 'Escribe la tasa de cambio para añadir productos de otra moneda.'
            : 'Estos productos no tienen precio en USD para convertirlos.'}
        </p>
        {missingRate && onEditRate ? (
          <button
            type="button"
            onClick={onEditRate}
            className="inline-flex min-h-12 items-center font-semibold text-brand underline"
          >
            Escribir tasa
          </button>
        ) : null}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs font-medium text-muted">Disponibles en esta sesión</p>
      {atLimit ? (
        <p role="status" className="text-xs leading-relaxed text-muted">
          {QUOTE_LIMIT_MESSAGE}
        </p>
      ) : null}
      {missingRate ? (
        <p className="text-xs leading-relaxed text-muted">
          Falta la tasa de cambio para añadir productos de otra moneda.
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        {priced.map(({ product, unitPrice }) => (
          <div
            key={product.id}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
              {product.source === 'catalog' ? (
                <Store size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Calculator size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium text-ink">
                {product.name || 'Producto sin nombre'}
              </span>
              <span className="tabular text-xs text-muted">
                {formatMoneyWithCode(parseDecimal(unitPrice), quote.currency)}
              </span>
            </div>
            <Button
              variant="secondary"
              onClick={() => onAdd(product, unitPrice)}
              disabled={atLimit}
              icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />}
              className="min-h-12! px-3!"
            >
              Añadir
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
