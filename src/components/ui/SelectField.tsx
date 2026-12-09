import { useId } from 'react'

interface SelectFieldProps<T extends string> {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
  requirement?: 'required' | 'optional'
  hint?: string
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  requirement,
  hint,
}: SelectFieldProps<T>) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted">
          {label}
        </label>
        {requirement === 'required' ? (
          <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-brand">
            Obligatorio
          </span>
        ) : null}
      </div>
      <select
        id={id}
        value={value}
        aria-required={requirement === 'required' ? true : undefined}
        onChange={(event) => onChange(event.target.value as T)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="min-h-12 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-base text-ink outline-none transition-colors focus:border-brand focus:ring-2 focus:ring-brand/20"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
