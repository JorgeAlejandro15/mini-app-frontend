import { Copy, Trash2 } from 'lucide-react'
import { Button } from '../../../../../components/ui/Button'
import { Field } from '../../../../../components/ui/Field'
import { CurrencyFields } from '../../../components/CurrencyFields'
import type { CurrencyCode } from '../../../../../lib/money/currency'
import type { CommerceItemInput, ValidationErrors } from '../../../types'

interface Props {
  item: CommerceItemInput
  errors: ValidationErrors
  canRemove: boolean
  onChange: (path: string, value: string) => void
  onTouch: (path: string) => void
  onCurrencyChange: (currency: CurrencyCode) => void
  onRemove: () => void
  onDuplicate: () => void
}

export function CommerceEditor({
  item,
  errors,
  canRemove,
  onChange,
  onTouch,
  onCurrencyChange,
  onRemove,
  onDuplicate,
}: Props) {
  const field = (
    path: keyof CommerceItemInput & string,
    label: string,
    requirement: 'required' | 'optional',
    hint?: string,
  ) => (
    <Field
      label={label}
      value={String(item[path])}
      onValueChange={value => onChange(path, value)}
      onBlur={() => onTouch(path)}
      error={errors[path]}
      requirement={requirement}
      hint={hint}
      placeholder={path === 'name' ? 'Ej. Camisa artesanal' : undefined}
      inputMode={path === 'name' ? 'text' : 'decimal'}
    />
  )

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink">Datos del producto</h2>
          <p className="text-xs text-muted">Costes, margen y cantidad por unidad.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onDuplicate} aria-label="Duplicar producto">
            <Copy size={18} aria-hidden="true" />
          </Button>
          <Button
            variant="danger"
            onClick={onRemove}
            disabled={!canRemove}
            aria-label="Eliminar producto"
          >
            <Trash2 size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>
      {field('name', 'Nombre', 'required')}
      {field('unitCost', 'Coste de adquisición', 'required')}
      {field('transport', 'Transporte', 'optional', 'Vacío equivale a cero.')}
      {field('packaging', 'Embalaje', 'optional', 'Vacío equivale a cero.')}
      {field('otherCosts', 'Otros costes', 'optional', 'Vacío equivale a cero.')}
      {field('expensePercent', 'Gastos porcentuales', 'optional', 'Comisiones o fees sobre el coste.')}
      {field('marginPercent', 'Margen de beneficio', 'required', 'Porcentaje del precio de venta que es beneficio.')}
      {field('quantity', 'Cantidad de unidades', 'required')}
      <CurrencyFields
        currency={item.currency}
        usdRate={item.usdRate}
        errors={errors}
        onCurrencyChange={onCurrencyChange}
        onRateChange={value => onChange('usdRate', value)}
        onTouch={onTouch}
      />
    </section>
  )
}
