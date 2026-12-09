import { useEffect } from 'react'
import { useAppNavigation } from './app/navigation'
import { HomeScreen } from './app/screens/HomeScreen'
import { AppHeader } from './components/layout/AppHeader'
import { BottomNav } from './components/layout/BottomNav'
import { ThemeProvider } from './components/providers/ThemeProvider'
import { CalculatorScreen } from './features/calculator/components/CalculatorScreen'
import { CatalogScreen } from './features/catalog/components/CatalogScreen'
import { PublicCatalogScreen } from './features/catalog/components/PublicCatalogScreen'
import { catalogSlugFromPath } from './features/catalog/lib/publicCatalog'
import { QuoteScreen } from './features/quote/components/QuoteScreen'
import { initializePermissions } from './lib/permissions/store'
import { notifyReady, waitForQvaPay } from './lib/qvapay/sdk'

function AppContent() {
  const { view, navigate, goBack } = useAppNavigation()

  useEffect(() => {
    let active = true
    void waitForQvaPay().then(() => {
      if (active) void notifyReady()
    })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    void initializePermissions()
    const retry = () => {
      void initializePermissions()
    }
    window.addEventListener('focus', retry)
    window.addEventListener('online', retry)
    return () => {
      window.removeEventListener('focus', retry)
      window.removeEventListener('online', retry)
    }
  }, [])

  return (
    <div className="min-h-svh bg-page">
      <AppHeader view={view} onBack={goBack} />
      <main>
        {view === 'home' ? <HomeScreen onNavigate={navigate} /> : null}
        {view === 'calculator' ? <CalculatorScreen /> : null}
        {view === 'quote' ? <QuoteScreen /> : null}
        {view === 'catalog' ? <CatalogScreen /> : null}
      </main>
      <BottomNav view={view} onNavigate={navigate} />
    </div>
  )
}

const publicSlug = catalogSlugFromPath(window.location.pathname)

export default function App() {
  if (publicSlug !== null) {
    return (
      <ThemeProvider>
        <PublicCatalogScreen slug={publicSlug} />
      </ThemeProvider>
    )
  }
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  )
}
