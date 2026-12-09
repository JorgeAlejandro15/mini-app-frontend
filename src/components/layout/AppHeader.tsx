import { ArrowLeft, Sparkles } from 'lucide-react'
import type { AppView } from '../../app/navigation'
import { VIEW_LABELS } from '../../app/navigation'
import { useTheme } from '../providers/themeContext'

interface AppHeaderProps {
  view: AppView
  onBack: () => void
}

export function AppHeader({ view, onBack }: AppHeaderProps) {
  const { nativeHeader } = useTheme()

  // QvaPay ya pinta su barra con logo, nombre y botón atrás: no duplicarla.
  if (nativeHeader) return null

  return (
    <header className="app-gutter flex min-h-14 items-center gap-3 border-b border-line bg-surface/80 backdrop-blur-sm">
      {view === 'home' ? (
        <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-brand-ink">
          <Sparkles size={18} strokeWidth={2} aria-hidden="true" />
        </span>
      ) : (
        <button
          type="button"
          onClick={onBack}
          aria-label="Volver"
          className="flex size-11 items-center justify-center rounded-xl text-ink hover:bg-brand-soft"
        >
          <ArrowLeft size={20} strokeWidth={2} aria-hidden="true" />
        </button>
      )}
      <div className="min-w-0">
        <p className="text-sm leading-tight font-semibold text-ink">QvaTools</p>
        <p className="truncate text-xs text-muted">
          {view === 'home' ? 'Herramientas para tu negocio' : VIEW_LABELS[view]}
        </p>
      </div>
    </header>
  )
}
