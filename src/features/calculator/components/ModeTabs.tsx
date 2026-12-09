import { useRef, type KeyboardEvent } from 'react'
import { Check } from 'lucide-react'
import { MODES } from '../modes'
import type { CalculatorMode } from '../types'

interface Props {
  value: CalculatorMode
  downloaded: CalculatorMode[]
  onChange: (mode: CalculatorMode) => void
}

export function ModeTabs({ value, downloaded, onChange }: Props) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const activeIndex = MODES.findIndex(mode => mode.value === value)

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next =
      event.key === 'ArrowRight' ? (index + 1) % MODES.length
        : event.key === 'ArrowLeft' ? (index - 1 + MODES.length) % MODES.length
          : event.key === 'Home' ? 0
            : event.key === 'End' ? MODES.length - 1
              : null
    if (next === null) return
    event.preventDefault()
    onChange(MODES[next]!.value)
    refs.current[next]?.focus()
  }

  return (
    <div>
      <div
        role="tablist"
        aria-label="Modalidad de cálculo"
        aria-describedby="mode-description"
        className="min-[360px]:flex hidden gap-1 rounded-xl border border-line bg-surface-soft p-1"
      >
        {MODES.map((mode, index) => {
          const active = mode.value === value
          const done = downloaded.includes(mode.value)
          return (
            <button
              key={mode.value}
              ref={element => { refs.current[index] = element }}
              role="tab"
              id={`mode-tab-${mode.value}`}
              aria-controls={`mode-panel-${mode.value}`}
              aria-selected={active}
              tabIndex={active ? 0 : -1}
              onClick={() => onChange(mode.value)}
              onKeyDown={event => onKeyDown(event, index)}
              className={`flex min-h-12 min-w-0 flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg px-1.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 ${
                active
                  ? 'bg-brand text-brand-ink focus-visible:outline-brand-ink'
                  : 'text-muted hover:text-ink focus-visible:outline-brand'
              }`}
              aria-label={done ? `${mode.label}, informe descargado` : mode.label}
            >
              {mode.label}
              {done ? <Check size={14} aria-hidden="true" /> : null}
            </button>
          )
        })}
      </div>
      <label className="sr-only min-[360px]:hidden" htmlFor="mode-select">
        Modalidad
      </label>
      <select
        id="mode-select"
        value={value}
        onChange={event => onChange(event.target.value as CalculatorMode)}
        className="min-h-12 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink min-[360px]:hidden"
      >
        {MODES.map(mode => <option key={mode.value} value={mode.value}>{mode.label}</option>)}
      </select>
      <p id="mode-description" className="mt-2 text-xs text-muted">
        {MODES[activeIndex]?.description}
      </p>
    </div>
  )
}
