import { useEffect, useRef } from 'react'
import { AlertCircle, Clock3 } from 'lucide-react'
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
  error?: string
  alert?: string
  expired?: boolean
  undoLabel?: string
  onUndo?: () => void
  sessionPrice?: string | null
  sessionMinutes?: number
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
  error,
  alert,
  expired = false,
  undoLabel,
  onUndo,
  sessionPrice,
  sessionMinutes,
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

  const critical = Boolean(alert && expired)
  const notice = critical ? alert : error ?? alert ?? status
  const danger = critical || Boolean(error)
  const noticeRole = danger ? 'alert' : 'status'

  return (
    <div ref={ref} className="sticky bottom-(--nav-h) z-20 mt-6 border-t border-line bg-surface app-gutter pt-2 pb-3">
      <div className="flex flex-col gap-1">
        <div className="action-bar-optional flex items-start justify-between gap-3">
          <p className="min-w-0 break-words text-xs text-muted">{context}</p>
          <SessionInfo price={sessionPrice} minutes={sessionMinutes} />
        </div>
        {notice ? (
          <p
            role={noticeRole}
            className={`flex min-w-0 items-start gap-1.5 text-xs break-words ${danger ? 'text-danger' : alert ? 'text-brand' : 'text-muted'}`}
          >
            {danger ? (
              <AlertCircle size={16} aria-hidden="true" />
            ) : alert ? (
              <Clock3 size={16} aria-hidden="true" />
            ) : null}
            {notice}
          </p>
        ) : null}
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-3">
        <span className="tabular min-w-0 truncate text-base font-semibold text-ink">{price}</span>
        <span
          aria-live="polite"
          aria-atomic="true"
          className="tabular shrink-0 text-xs text-muted"
        >
          {time}
        </span>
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
