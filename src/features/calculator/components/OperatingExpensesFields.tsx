import { ChevronDown } from 'lucide-react'
import { Field } from '../../../components/ui/Field'
import type { OperatingExpensesInput, ValidationErrors } from '../types'

interface Props {
  value: OperatingExpensesInput
  errors: ValidationErrors
  warning?: boolean
  warningText?: string
  onChange: (field: keyof OperatingExpensesInput, value: string) => void
  onTouch: (path: string) => void
}

export function OperatingExpensesFields({
  value,
  errors,
  warning,
  warningText,
  onChange,
  onTouch,
}: Props) {
  return (
    <div className="flex flex-col gap-2">
      <details className="group rounded-xl border border-line bg-surface p-3">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0">Gastos operativos</span>
            <span className="truncate text-xs font-normal text-muted whitespace-nowrap">
              {value.monthlyFixedCosts ? `${value.monthlyFixedCosts}/mes` : 'Sin datos'}
            </span>
          </span>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className="shrink-0 text-muted transition-transform group-open:rotate-180"
          />
        </summary>
        <div className="mt-3 flex flex-col gap-3">
          <p className="text-xs text-muted">
            Alquiler, luz, internet y herramientas que pagas cada mes. Si pagas 1.000 CUP y facturas
            100 horas, cada hora cuesta 10 CUP. Se reparte según las horas de este trabajo.
            Si rellenas uno de los dos campos, rellena también el otro.
          </p>
          <Field
            label="Gastos fijos mensuales"
            value={value.monthlyFixedCosts}
            onValueChange={value => onChange('monthlyFixedCosts', value)}
            onBlur={() => onTouch('operating.monthlyFixedCosts')}
            error={errors['operating.monthlyFixedCosts']}
            requirement="optional"
            hint="Escribe solo un número, por ejemplo 1000."
            placeholder="Ej. 1000"
          />
          <Field
            label="Horas facturables al mes"
            value={value.monthlyBillableHours}
            onValueChange={value => onChange('monthlyBillableHours', value)}
            onBlur={() => onTouch('operating.monthlyBillableHours')}
            error={errors['operating.monthlyBillableHours']}
            requirement="optional"
            hint="Escribe solo un número mayor que cero, por ejemplo 100."
            placeholder="Ej. 100"
          />
        </div>
      </details>
      {warning ? <p role="status" className="text-xs font-medium text-danger">{warningText}</p> : null}
    </div>
  )
}
