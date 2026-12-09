import { useId } from 'react'

interface TextareaFieldProps {
  label: string
  value: string
  onValueChange: (value: string) => void
  requirement?: 'required' | 'optional'
  placeholder?: string
  hint?: string
  rows?: number
  maxLength?: number
  error?: string
}

export function TextareaField({
  label,
  value,
  onValueChange,
  requirement,
  placeholder,
  hint,
  rows = 3,
  maxLength,
  error,
}: TextareaFieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined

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
      <textarea
        id={id}
        rows={rows}
        aria-required={requirement === 'required' ? true : undefined}
        value={value}
        placeholder={placeholder}
        maxLength={maxLength}
        onChange={(event) => onValueChange(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`w-full resize-y rounded-xl border bg-surface px-3.5 py-2.5 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 ${
          error ? 'border-danger' : 'border-line'
        }`}
      />
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}
