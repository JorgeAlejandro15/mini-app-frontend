import { ChevronDown, Plus, Trash2 } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Field } from '../../../components/ui/Field'
import type { ValidationErrors } from '../types'

export type LineList = 'materials' | 'additionalCosts' | 'directCosts'

interface Props {
  title: string
  list: LineList
  lines: Array<{ id: string; name: string; unitPrice?: string; quantity?: string; amount?: string }>
  errors: ValidationErrors
  hint: string
  addLabel: string
  currency?: string
  onChange: (lineId: string, field: string, value: string) => void
  onAdd: () => void
  onRemove: (lineId: string) => void
  onTouch: (path: string) => void
}

export function CostLinesEditor({
  title,
  list,
  lines,
  errors,
  hint,
  addLabel,
  currency,
  onChange,
  onAdd,
  onRemove,
  onTouch,
}: Props) {
  const isMaterials = list === 'materials'
  return (
    <details open className="group rounded-xl border border-line bg-surface p-3">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="shrink-0">{title}</span>
          <span className="truncate text-xs font-normal text-muted">{lines.length} de 20</span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="shrink-0 text-muted transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-xs text-muted">{hint}</p>
        {lines.map(line => (
          <div key={line.id} className="flex flex-col gap-2 rounded-xl border border-line bg-surface-soft/60 p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <Field
                  label="Descripción"
                  value={line.name}
                  onValueChange={value => onChange(line.id, 'name', value)}
                  onBlur={() => onTouch(`${list}.${line.id}.name`)}
                  error={errors[`${list}.${line.id}.name`]}
                  requirement="optional"
                  placeholder={isMaterials ? 'Ej. Tela' : 'Ej. Hosting'}
                  inputMode="text"
                />
              </div>
              <Button
                variant="danger"
                aria-label={`Eliminar ${line.name || 'línea'}`}
                onClick={() => onRemove(line.id)}
                className="shrink-0"
              >
                <Trash2 size={18} aria-hidden="true" />
              </Button>
            </div>
            {isMaterials ? (
              <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
                <Field
                  label="Precio unitario"
                  value={line.unitPrice ?? ''}
                  onValueChange={value => onChange(line.id, 'unitPrice', value)}
                  onBlur={() => onTouch(`${list}.${line.id}.unitPrice`)}
                  error={errors[`${list}.${line.id}.unitPrice`]}
                  requirement="optional"
                  hint="Opcional si la línea está vacía; obligatorio si la rellenas."
                  suffix={currency}
                  
                />
                <Field
                  label="Cantidad"
                  value={line.quantity ?? ''}
                  onValueChange={value => onChange(line.id, 'quantity', value)}
                  onBlur={() => onTouch(`${list}.${line.id}.quantity`)}
                  error={errors[`${list}.${line.id}.quantity`]}
                  requirement="optional"
                  hint="Opcional si la línea está vacía; obligatorio si la rellenas."
                  suffix="u"
                />
              </div>
            ) : (
              <Field
                label="Importe"
                value={line.amount ?? ''}
                onValueChange={value => onChange(line.id, 'amount', value)}
                onBlur={() => onTouch(`${list}.${line.id}.amount`)}
                error={errors[`${list}.${line.id}.amount`]}
                requirement="optional"
                hint="Opcional si la línea está vacía; obligatorio si la rellenas."
                suffix={currency}
              />
            )}
          </div>
        ))}
        <Button variant="secondary" fullWidth className="border-dashed" onClick={onAdd} disabled={lines.length >= 20}>
          <Plus size={18} aria-hidden="true" />
          {lines.length >= 20 ? 'Máximo de 20 líneas' : addLabel}
        </Button>
      </div>
    </details>
  )
}
