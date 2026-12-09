import { useEffect, useRef, type KeyboardEvent } from 'react'
import { Plus } from 'lucide-react'
import { MAX_ITEMS_PER_MODE } from '../constants'

interface Props {
  items: Array<{ id: string; name: string }>
  activeId: string
  errorIds: string[]
  noun: string
  tablistLabel: string
  addLabel: string
  onSelect: (id: string) => void
  onAdd: () => void
}

export function ItemTabs({ items, activeId, errorIds, noun, tablistLabel, addLabel, onSelect, onAdd }: Props) {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const activeIndex = items.findIndex(item => item.id === activeId)

  useEffect(() => {
    const element = activeIndex >= 0 ? refs.current[activeIndex] : undefined
    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }
  }, [activeIndex])

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next =
      event.key === 'ArrowRight' ? (index + 1) % items.length
        : event.key === 'ArrowLeft' ? (index - 1 + items.length) % items.length
          : event.key === 'Home' ? 0
            : event.key === 'End' ? items.length - 1
              : null
    if (next === null) return
    event.preventDefault()
    onSelect(items[next]!.id)
    refs.current[next]?.focus()
  }

  return (
    <div className="flex items-center gap-2">
      <div
        role="tablist"
        aria-label={tablistLabel}
        className="flex min-w-0 flex-1 gap-2 overflow-x-auto"
      >
        {items.map((item, index) => {
          const active = item.id === activeId
          const error = errorIds.includes(item.id)
          return (
            <button
              key={item.id}
              ref={element => { refs.current[index] = element }}
              role="tab"
              id={`item-tab-${item.id}`}
              aria-selected={active}
              aria-controls="item-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onSelect(item.id)}
              onKeyDown={event => onKeyDown(event, index)}
              aria-label={`${item.name || `${noun} ${index + 1}`}${error ? ', tiene errores' : ''}`}
              className={`flex min-h-12 shrink-0 items-center gap-2 rounded-xl border px-3 text-sm ${
                active
                  ? 'border-brand bg-brand-soft text-brand'
                  : 'border-line bg-surface text-muted'
              }`}
            >
              <span className="max-w-[12rem] truncate">{item.name || `${noun} ${index + 1}`}</span>
              {error ? <span className="size-1.5 shrink-0 rounded-full bg-danger" aria-hidden="true" /> : null}
            </button>
          )
        })}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <span className="whitespace-nowrap text-xs text-muted">
          {items.length} de {MAX_ITEMS_PER_MODE}
        </span>
        <button
          type="button"
          onClick={onAdd}
          disabled={items.length >= MAX_ITEMS_PER_MODE}
          aria-label={addLabel}
          className="flex size-12 items-center justify-center rounded-xl border border-dashed border-brand text-brand disabled:opacity-45"
        >
          <Plus size={20} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
