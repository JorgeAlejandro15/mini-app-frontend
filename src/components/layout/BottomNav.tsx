import { Calculator, FileText, House, LayoutGrid, type LucideIcon } from 'lucide-react'
import type { AppView } from '../../app/navigation'
import { isActiveNavItem, NAV_ITEMS, VIEW_LABELS } from '../../app/navigation'

const ICONS: Record<AppView, LucideIcon> = {
  home: House,
  calculator: Calculator,
  catalog: LayoutGrid,
  quote: FileText,
}

interface BottomNavProps {
  view: AppView
  onNavigate: (view: AppView) => void
}

export function BottomNav({ view, onNavigate }: BottomNavProps) {
  return (
    <nav
      aria-label="Herramientas"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto flex w-full max-w-xl">
        {NAV_ITEMS.map((item) => {
          const Icon = ICONS[item]
          const active = isActiveNavItem(view, item)

          return (
            <button
              key={item}
              type="button"
              onClick={() => onNavigate(item)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-medium transition-colors ${
                active ? 'text-brand' : 'text-muted'
              }`}
            >
              {active ? (
                <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-brand" aria-hidden="true" />
              ) : null}
              <Icon size={20} strokeWidth={1.8} aria-hidden="true" />
              <span>{VIEW_LABELS[item]}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
