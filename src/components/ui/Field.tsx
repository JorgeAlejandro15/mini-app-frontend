import { useId, type Ref } from 'react'

interface FieldProps {
  label: string
  value: string
  onValueChange: (value: string) => void
  requirement?: 'required' | 'optional'
  hint?: string
  error?: string
  suffix?: string
  placeholder?: string
  inputMode?: 'text' | 'decimal' | 'numeric' | 'tel' | 'email'
  autoComplete?: string
  id?: string
  inputRef?: Ref<HTMLInputElement>
  list?: string
  maxLength?: number
  disabled?: boolean
  onBlur?: () => void
}

export function Field({
  label,
  value,
  onValueChange,
  requirement,
  hint,
  error,
  suffix,
  placeholder,
  inputMode = 'decimal',
  autoComplete = 'off',
  id,
  inputRef,
  list,
  maxLength,
  disabled,
  onBlur,
}: FieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={fieldId} className="text-sm font-medium text-muted">
          {label}
        </label>
        {requirement === 'required' ? (
          <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-brand">
            Obligatorio
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input
          ref={inputRef}
          id={fieldId}
          type="text"
          aria-required={requirement === 'required' ? true : undefined}
          inputMode={inputMode}
          autoComplete={autoComplete}
          list={list}
          maxLength={maxLength}
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onBlur={onBlur}
          onChange={(event) => onValueChange(event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`calculator-field tabular min-h-12 w-full rounded-xl border bg-surface px-3.5 py-2.5 pr-14 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 ${
            error ? 'border-danger' : 'border-line'
          }`}
        />
        {suffix ? (
          <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm font-medium text-muted">
            {suffix}
          </span>
        ) : null}
      </div>
      {error ? (
        <p id={`${fieldId}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fieldId}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
