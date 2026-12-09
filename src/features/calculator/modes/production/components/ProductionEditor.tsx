import { Copy, Trash2 } from 'lucide-react'
import { Button } from '../../../../../components/ui/Button'
import { Field } from '../../../../../components/ui/Field'
import type { CurrencyCode } from '../../../../../lib/money/currency'
import { CostLinesEditor } from '../../../components/CostLinesEditor'
import { CurrencyFields } from '../../../components/CurrencyFields'
import { OperatingExpensesFields } from '../../../components/OperatingExpensesFields'
import type { ProductionItemInput, ValidationErrors } from '../../../types'
import { capacityWarningText } from '../calculate'

interface Props {
  item: ProductionItemInput
  errors: ValidationErrors
  canRemove: boolean
  capacityWarning: boolean
  onChange: (path: string, value: string) => void
  onTouch: (path: string) => void
  onCurrencyChange: (currency: CurrencyCode) => void
  onRemove: () => void
  onDuplicate: () => void
  onAddLine: (list: string) => void
  onUpdateLine: (list: string, lineId: string, patch: Record<string, string>) => void
  onRemoveLine: (list: string, lineId: string) => void
}

export function ProductionEditor({
  item,
  errors,
  canRemove,
  capacityWarning,
  onChange,
  onTouch,
  onCurrencyChange,
  onRemove,
  onDuplicate,
  onAddLine,
  onUpdateLine,
  onRemoveLine,
}: Props) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-ink">Datos del producto</h2>
          <p className="text-xs text-muted">Materiales, tiempo y gastos por unidad.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onDuplicate} aria-label="Duplicar producto">
            <Copy size={18} aria-hidden="true" />
          </Button>
          <Button variant="danger" onClick={onRemove} disabled={!canRemove} aria-label="Eliminar producto">
            <Trash2 size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <Field
        label="Nombre"
        value={item.name}
        onValueChange={value => onChange('name', value)}
        onBlur={() => onTouch('name')}
        error={errors.name}
        requirement="required"
        placeholder="Ej. Bolso de fieltro"
        inputMode="text"
      />

      <CostLinesEditor
        title="Materiales"
        list="materials"
        lines={item.materials}
        errors={errors}
        hint="Lo que compras para fabricar una unidad. Si compras por lote, divide el coste del lote entre las unidades que rinde."
        addLabel="Añadir material"
        currency={item.currency}
        onChange={(lineId, field, value) => onUpdateLine('materials', lineId, { [field]: value })}
        onAdd={() => onAddLine('materials')}
        onRemove={lineId => onRemoveLine('materials', lineId)}
        onTouch={onTouch}
      />

      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-ink">Mano de obra</p>
        <div role="group" aria-label="Tipo de mano de obra" className="grid grid-cols-2 gap-2">
          {(['hourly', 'fixed'] as const).map(mode => (
            <button
              key={mode}
              type="button"
              aria-pressed={item.laborMode === mode}
              onClick={() => onChange('laborMode', mode)}
              className={`min-h-12 rounded-xl border text-sm font-medium ${
                item.laborMode === mode
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-line bg-surface text-muted'
              }`}
            >
              {mode === 'hourly' ? 'Por horas' : 'Monto fijo'}
            </button>
          ))}
        </div>
        <Field
          label="Horas por unidad"
          value={item.hours}
          onValueChange={value => onChange('hours', value)}
          onBlur={() => onTouch('hours')}
          error={errors.hours}
          requirement="required"
          hint="Las horas también reparten los gastos fijos y calculan tu tarifa efectiva."
        />
        {item.laborMode === 'hourly' ? (
          <Field
            label="Valor de tu hora"
            value={item.hourlyRate}
            onValueChange={value => onChange('hourlyRate', value)}
            onBlur={() => onTouch('hourlyRate')}
            error={errors.hourlyRate}
            requirement="required"
          />
        ) : (
          <Field
            label="Monto fijo por unidad"
            value={item.fixedLabor}
            onValueChange={value => onChange('fixedLabor', value)}
            onBlur={() => onTouch('fixedLabor')}
            error={errors.fixedLabor}
            requirement="required"
          />
        )}
      </div>

      <CostLinesEditor
        title="Costes adicionales"
        list="additionalCosts"
        lines={item.additionalCosts}
        errors={errors}
        hint="Embalaje, transporte o comisiones puntuales, por unidad."
        addLabel="Añadir coste"
        currency={item.currency}
        onChange={(lineId, field, value) => onUpdateLine('additionalCosts', lineId, { [field]: value })}
        onAdd={() => onAddLine('additionalCosts')}
        onRemove={lineId => onRemoveLine('additionalCosts', lineId)}
        onTouch={onTouch}
      />

      <OperatingExpensesFields
        value={item.operating}
        errors={errors}
        warning={capacityWarning}
        warningText={capacityWarningText()}
        onChange={(field, value) => onChange(`operating.${field}`, value)}
        onTouch={onTouch}
      />

      <Field
        label="Gastos porcentuales"
        value={item.expensePercent}
        onValueChange={value => onChange('expensePercent', value)}
        onBlur={() => onTouch('expensePercent')}
        error={errors.expensePercent}
        requirement="optional"
      />
      <Field
        label="Margen de beneficio"
        value={item.marginPercent}
        onValueChange={value => onChange('marginPercent', value)}
        onBlur={() => onTouch('marginPercent')}
        error={errors.marginPercent}
        requirement="required"
      />
      <Field
        label="Cantidad de unidades"
        value={item.quantity}
        onValueChange={value => onChange('quantity', value)}
        onBlur={() => onTouch('quantity')}
        error={errors.quantity}
        requirement="required"
        hint="Unidades idénticas que vas a vender."
      />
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
