import { Copy, Trash2 } from 'lucide-react'
import { Button } from '../../../../../components/ui/Button'
import { Field } from '../../../../../components/ui/Field'
import type { CurrencyCode } from '../../../../../lib/money/currency'
import { CostLinesEditor } from '../../../components/CostLinesEditor'
import { CurrencyFields } from '../../../components/CurrencyFields'
import { OperatingExpensesFields } from '../../../components/OperatingExpensesFields'
import type { ServiceItemInput, ValidationErrors } from '../../../types'
import { capacityWarningText } from '../../production/calculate'

interface Props {
  item: ServiceItemInput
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

export function ServiceEditor({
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
          <h2 className="text-base font-bold text-ink">Datos del servicio</h2>
          <p className="text-xs text-muted">Tiempo, costes y margen del proyecto.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onDuplicate} aria-label="Duplicar servicio">
            <Copy size={18} aria-hidden="true" />
          </Button>
          <Button variant="danger" onClick={onRemove} disabled={!canRemove} aria-label="Eliminar servicio">
            <Trash2 size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>

      <Field
        label="Nombre del servicio o proyecto"
        value={item.name}
        onValueChange={value => onChange('name', value)}
        onBlur={() => onTouch('name')}
        error={errors.name}
        requirement="required"
        placeholder="Ej. Landing page para restaurante"
        inputMode="text"
      />
      <Field
        label="Horas estimadas"
        value={item.hours}
        onValueChange={value => onChange('hours', value)}
        onBlur={() => onTouch('hours')}
        error={errors.hours}
        requirement="required"
      />
      <Field
        label="Tarifa por hora"
        value={item.hourlyRate}
        onValueChange={value => onChange('hourlyRate', value)}
        onBlur={() => onTouch('hourlyRate')}
        error={errors.hourlyRate}
        requirement="required"
      />

      <CostLinesEditor
        title="Costes directos"
        list="directCosts"
        lines={item.directCosts}
        errors={errors}
        hint="Licencias, hosting, dominio, equipos o subcontratos del proyecto."
        addLabel="Añadir coste directo"
        currency={item.currency}
        onChange={(lineId, field, value) => onUpdateLine('directCosts', lineId, { [field]: value })}
        onAdd={() => onAddLine('directCosts')}
        onRemove={lineId => onRemoveLine('directCosts', lineId)}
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
        label="Cantidad de proyectos"
        value={item.quantity}
        onValueChange={value => onChange('quantity', value)}
        onBlur={() => onTouch('quantity')}
        error={errors.quantity}
        requirement="required"
        hint="Número de proyectos o entregables iguales."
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
