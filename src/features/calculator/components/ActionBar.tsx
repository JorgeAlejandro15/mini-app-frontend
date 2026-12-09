import { useEffect, useRef } from 'react'
import { Button } from '../../../components/ui/Button'
import { SessionInfo } from './SessionInfo'
import { UndoToast } from './UndoToast'

interface Props {
  context: string
  price: string
  time: string
  buttonLabel: string
  buttonDisabled: boolean
  busy?: boolean
  onButton: () => void
  status?: string
  undoLabel?: string
  onUndo?: () => void
}

export function ActionBar({
  context,
  price,
  time,
  buttonLabel,
  buttonDisabled,
  busy,
  onButton,
  status,
  undoLabel,
  onUndo,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--action-h', `${element.offsetHeight}px`)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="sticky bottom-(--nav-h) z-20 mt-6 border-t border-line bg-surface app-gutter pt-2 pb-3">
      <div className="action-bar-optional flex items-start justify-between gap-3">
        <p role="status" className="min-w-0 break-words text-xs text-muted">{status ?? context}</p>
        <SessionInfo />
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="tabular min-w-0 truncate text-base font-semibold text-ink">{price}</span>
        <span className="hidden shrink-0 text-xs text-muted min-[360px]:block">{time}</span>
      </div>
      {undoLabel && onUndo ? <UndoToast label={undoLabel} onUndo={onUndo} /> : null}
      <div className="action-bar-optional">
        <Button
          size="lg"
          fullWidth
          disabled={buttonDisabled}
          aria-busy={busy || undefined}
          onClick={onButton}
          className="mt-2"
        >
          {buttonLabel}
        </Button>
      </div>
    </div>
  )
}
