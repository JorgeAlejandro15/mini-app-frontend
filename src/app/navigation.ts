import { useCallback, useEffect, useState } from 'react'
import { setNativeSubtitle } from '../lib/qvapay/sdk'

export type AppView = 'home' | 'calculator' | 'catalog' | 'quote'

const VIEWS: readonly AppView[] = ['home', 'calculator', 'catalog', 'quote']

export const NAV_ITEMS: readonly AppView[] = VIEWS

export function isActiveNavItem(view: AppView, item: AppView): boolean {
  return view === item
}

export const VIEW_LABELS: Record<AppView, string> = {
  home: 'Inicio',
  calculator: 'Calculadora',
  catalog: 'Catálogos QR',
  quote: 'Cotizaciones',
}

function readView(): AppView {
  const hash = window.location.hash.replace('#', '')
  if (VIEWS.includes(hash as AppView)) return hash as AppView

  const state = history.state as { view?: unknown } | null
  const view = state?.view
  return typeof view === 'string' && VIEWS.includes(view as AppView) ? (view as AppView) : 'home'
}

/**
 * Navegación por historial sin router: así el botón atrás de QvaPay
 * se convierte automáticamente en flecha al entrar en una herramienta.
 */
export function useAppNavigation() {
  const [view, setView] = useState<AppView>(readView)

  useEffect(() => {
    if (!history.state?.view) history.replaceState({ view: 'home' }, '')
    const onPopState = () => setView(readView())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    void setNativeSubtitle(view === 'home' ? null : VIEW_LABELS[view])
  }, [view])

  const navigate = useCallback((next: AppView) => {
    if (next === readView()) return
    history.pushState({ view: next }, '', next === 'home' ? window.location.pathname : `#${next}`)
    setView(next)
  }, [])

  const goBack = useCallback(() => {
    if (readView() !== 'home') history.back()
  }, [])

  return { view, navigate, goBack }
}
