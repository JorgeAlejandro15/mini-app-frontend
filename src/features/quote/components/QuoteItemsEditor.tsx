import type { ReactNode } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Field } from '../../../components/ui/Field'
import { currencySymbol } from '../../../lib/money/currency'
import type { CurrencyCode } from '../../../lib/money/currency'
import { canAddQuoteItem, MAX_QUOTE_ITEMS, QUOTE_LIMIT_MESSAGE } from '../constants'
import type { QuoteItem, QuoteValidationErrors } from '../types'

type ItemField = Exclude<keyof QuoteItem, 'id'>

interface QuoteItemsEditorProps {
  items: QuoteItem[]
  currency: CurrencyCode
  errors: QuoteValidationErrors['items']
  onItemChange: (id: string, field: ItemField, value: string) => void
  onAdd: () => void
  onRemove: (id: string) => void
  children?: ReactNode
}

export function QuoteItemsEditor({
  items,
  currency,
  errors,
  onItemChange,
  onAdd,
  onRemove,
  children,
}: QuoteItemsEditorProps) {
  const symbol = currencySymbol(currency)
  const atLimit = !canAddQuoteItem(items)

  return (
    <div className="flex flex-col gap-4">
      {children}

      <div className="flex flex-col gap-3">
        {items.map((item, index) => {
          const itemErrors = errors[item.id] ?? {}
          return (
            <div
              key={item.id}
              data-item-id={item.id}
              className="rounded-xl border border-line bg-surface p-3.5"
            >
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-muted">Producto {index + 1}</span>
                {items.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => onRemove(item.id)}
                    aria-label={`Eliminar producto ${index + 1}`}
                    className="flex size-12 items-center justify-center rounded-xl text-danger hover:bg-danger-soft"
                  >
                    <Trash2 size={17} strokeWidth={1.9} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
              <div className="flex flex-col gap-3">
                <Field
                  label="Descripción"
                  value={item.description}
                  onValueChange={(value) => onItemChange(item.id, 'description', value)}
                  requirement="required"
                  placeholder="Ej. Camisa artesanal"
                  inputMode="text"
                  error={itemErrors.description}
                />
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Field
                    label="Cantidad"
                    value={item.quantity}
                    onValueChange={(value) => onItemChange(item.id, 'quantity', value)}
                    requirement="required"
                    suffix="u"
                    inputMode="numeric"
                    error={itemErrors.quantity}
                  />
                  <Field
                    label="Precio unitario"
                    value={item.unitPrice}
                    onValueChange={(value) => onItemChange(item.id, 'unitPrice', value)}
                    requirement="required"
                    suffix={symbol}
                    error={itemErrors.unitPrice}
                  />
                  <Field
                    label="Descuento"
                    value={item.discountPercent}
                    onValueChange={(value) => onItemChange(item.id, 'discountPercent', value)}
                    suffix="%"
                    error={itemErrors.discountPercent}
                  />
                </div>
              </div>
            </div>
          )
        })}
      </div>

      <p className="text-xs font-medium text-muted">
        {items.length} de {MAX_QUOTE_ITEMS}
      </p>
      <Button
        variant="ghost"
        fullWidth
        onClick={onAdd}
        disabled={atLimit}
        icon={<Plus size={17} strokeWidth={2} aria-hidden="true" />}
      >
        Añadir producto
      </Button>
      {atLimit ? (
        <p role="status" className="text-xs leading-relaxed text-muted">
          {QUOTE_LIMIT_MESSAGE}
        </p>
      ) : null}
    </div>
  )
}
