import { ChevronDown } from 'lucide-react'
import { Field } from '../../../components/ui/Field'
import { SelectField } from '../../../components/ui/SelectField'
import { CURRENCIES, type CurrencyCode } from '../../../lib/money/currency'
import type { ValidationErrors } from '../types'

interface Props {
  currency: CurrencyCode
  usdRate: string
  errors: ValidationErrors
  onCurrencyChange: (value: CurrencyCode) => void
  onRateChange: (value: string) => void
  onTouch: (path: string) => void
}

const OPTIONS = CURRENCIES.map(currency => ({ value: currency.code, label: currency.label }))

export function CurrencyFields({
  currency,
  usdRate,
  errors,
  onCurrencyChange,
  onRateChange,
  onTouch,
}: Props) {
  const isUsd = currency === 'USD'
  return (
    <details className="group rounded-xl border border-line bg-surface p-3">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0">Moneda y tasa</span>
          <span className="truncate text-xs font-normal text-muted">
            {currency} · 1 USD = {isUsd ? '1' : usdRate || '—'} {currency}
          </span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-3 flex flex-col gap-3">
      <SelectField
        label="Moneda"
        value={currency}
        options={OPTIONS}
        onChange={onCurrencyChange}
        requirement="required"
        hint="La moneda de venta de este ítem."
      />
      <Field
        label="Tasa de conversión"
        value={isUsd ? '1' : usdRate}
        onValueChange={onRateChange}
        requirement="required"
        disabled={isUsd}
        suffix={isUsd ? 'USD' : 'por USD'}
        hint={isUsd ? 'La moneda ya está en USD.' : 'Cuántas unidades de tu moneda vale 1 USD.'}
        error={errors.usdRate}
        onBlur={() => onTouch('usdRate')}
      />
      </div>
    </details>
  )
}
