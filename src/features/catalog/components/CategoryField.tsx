import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, Plus } from 'lucide-react'
import { CATALOG_CATEGORY_MAX, CATALOG_CATEGORY_SUGGESTIONS } from '../constants'

interface CategoryFieldProps {
  value: string
  onValueChange: (value: string) => void
  requirement?: 'required' | 'optional'
  error?: string
}

function normalize(text: string) {
  return text
    .trim()
    .toLocaleLowerCase('es')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function CategoryField({ value, onValueChange, requirement, error }: CategoryFieldProps) {
  const id = useId()
  const listId = `${id}-list`
  const hintId = `${id}-hint`
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)

  const query = normalize(value)
  const suggestions = useMemo(
    () =>
      CATALOG_CATEGORY_SUGGESTIONS.filter((suggestion) =>
        normalize(suggestion).includes(query),
      ),
    [query],
  )
  const exact = CATALOG_CATEGORY_SUGGESTIONS.some(
    (suggestion) => normalize(suggestion) === query,
  )
  const custom = query.length > 0 && !exact ? value.trim() : undefined
  const options: string[] = custom ? [...suggestions, custom] : [...suggestions]
  const optionId = (index: number) => `${id}-option-${index}`

  function select(option: string) {
    onValueChange(option)
    setOpen(false)
    setActiveIndex(-1)
  }

  function move(delta: number) {
    if (options.length === 0) return
    if (!open) {
      setOpen(true)
      setActiveIndex(delta > 0 ? 0 : options.length - 1)
      return
    }
    setActiveIndex((previous) => {
      const next = previous + delta
      return (next + options.length) % options.length
    })
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      move(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      move(-1)
    } else if (event.key === 'Enter' && open) {
      event.preventDefault()
      const option = activeIndex >= 0 ? options[activeIndex] : undefined
      if (option) select(option)
      else setOpen(false)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
      setActiveIndex(-1)
    } else if (event.key === 'Tab') {
      setOpen(false)
      setActiveIndex(-1)
    }
  }

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  return (
    <div className="flex flex-col gap-1.5" ref={rootRef}>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium text-muted">
          Categoría
        </label>
        {requirement ? (
          <span
            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
              requirement === 'required' ? 'bg-brand-soft text-brand' : 'bg-surface-soft text-muted'
            }`}
          >
            {requirement === 'required' ? 'Obligatorio' : 'Opcional'}
          </span>
        ) : null}
      </div>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          aria-required={requirement === 'required' ? true : undefined}
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : hintId}
          inputMode="text"
          autoComplete="off"
          maxLength={CATALOG_CATEGORY_MAX}
          placeholder="Ej. Ropa"
          value={value}
          onChange={(event) => {
            onValueChange(event.target.value)
            setActiveIndex(-1)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className={`tabular min-h-12 w-full rounded-xl border bg-surface py-2.5 pl-3.5 pr-14 text-base text-ink outline-none transition-colors placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 ${
            error ? 'border-danger' : 'border-line'
          }`}
        />
        <button
          type="button"
          aria-label={
            open ? 'Ocultar sugerencias de categoría' : 'Mostrar sugerencias de categoría'
          }
          aria-expanded={open}
          aria-controls={listId}
          onClick={() => {
            if (open) {
              setOpen(false)
              setActiveIndex(-1)
            } else {
              setOpen(true)
              inputRef.current?.focus()
            }
          }}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-muted transition-colors hover:bg-brand-soft hover:text-brand"
        >
          <ChevronDown
            size={18}
            strokeWidth={2}
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {open ? (
          <ul
            id={listId}
            role="listbox"
            aria-label="Categorías sugeridas"
            className="absolute z-30 mt-1.5 max-h-64 w-full overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-lg"
          >
            {options.map((option, index) => {
              const isCustom = custom !== undefined && option === custom
              const selected = !isCustom && normalize(option) === query
              return (
                <li
                  key={option}
                  id={optionId(index)}
                  role="option"
                  aria-selected={selected}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(option)}
                  onMouseEnter={() => setActiveIndex(index)}
                  className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors ${
                    activeIndex === index
                      ? 'bg-brand-soft text-brand'
                      : 'text-ink hover:bg-surface-soft'
                  }`}
                >
                  {isCustom ? (
                    <Plus size={16} strokeWidth={2} className="shrink-0 text-brand" aria-hidden="true" />
                  ) : null}
                  <span className="min-w-0 flex-1 truncate">
                    {isCustom ? `Usar «${option}»` : option}
                  </span>
                  {selected ? (
                    <Check size={16} strokeWidth={2} className="shrink-0 text-brand" aria-hidden="true" />
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : (
        <p id={hintId} className="text-xs text-muted">
          Elige una sugerencia o escribe tu propia categoría.
        </p>
      )}
    </div>
  )
}
