import { useEffect, useState } from 'react'
import { AlertCircle, Clock, MessageCircle, SearchX, WifiOff } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { fetchPublicCatalog } from '../../../lib/api/catalogs'
import { openExternalLink } from '../../../lib/qvapay/sdk'
import {
  catalogDocumentTitle,
  isValidCatalogSlug,
  parsePublicCatalog,
  publicCatalogErrorState,
} from '../lib/publicCatalog'
import { catalogWhatsAppLink } from '../lib/share'
import type { PublicCatalog } from '../types'
import { CatalogProductGrid } from './CatalogProductGrid'

interface PublicCatalogScreenProps {
  slug: string
}

type State =
  | { status: 'loading' }
  | { status: 'ready'; catalog: PublicCatalog }
  | { status: 'invalid' }
  | { status: 'not-found' | 'expired' }
  | { status: 'error'; message: string; retryable: boolean }

const QVATOOLS_URL = 'https://www.qvapay.com/apps/qvatools'

const expiresLabel = (expiresAt: string) =>
  new Date(expiresAt).toLocaleDateString('es-ES', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

function ErrorState({ state, onRetry }: { state: State; onRetry: () => void }) {
  const icon =
    state.status === 'not-found' ? (
      <SearchX size={32} strokeWidth={1.6} aria-hidden="true" />
    ) : state.status === 'expired' ? (
      <Clock size={32} strokeWidth={1.6} aria-hidden="true" />
    ) : state.status === 'error' && state.retryable ? (
      <WifiOff size={32} strokeWidth={1.6} aria-hidden="true" />
    ) : (
      <AlertCircle size={32} strokeWidth={1.6} aria-hidden="true" />
    )

  const title =
    state.status === 'invalid'
      ? 'Enlace no válido'
      : state.status === 'not-found'
        ? 'Catálogo no encontrado'
        : state.status === 'expired'
          ? 'Catálogo caducado'
          : 'No pudimos mostrar el catálogo'

  const message =
    state.status === 'error'
      ? state.message
      : state.status === 'invalid'
        ? 'Comprueba que el enlace esté completo.'
        : state.status === 'not-found'
          ? 'Puede que el enlace haya cambiado.'
          : state.status === 'expired'
            ? 'Pide al negocio un enlace nuevo.'
            : ''

  return (
    <div className="flex min-h-[60svh] flex-col items-center justify-center gap-3 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-brand-soft text-brand">
        {icon}
      </span>
      <h1 className="text-xl font-bold tracking-tight text-ink">{title}</h1>
      <p className="max-w-[42ch] text-sm leading-relaxed text-muted">{message}</p>
      {state.status === 'error' && state.retryable ? (
        <Button onClick={onRetry} className="mt-2">
          Reintentar
        </Button>
      ) : null}
    </div>
  )
}

function LoadingState() {
  return (
    <div className="min-h-svh bg-page app-gutter py-8" role="status" aria-live="polite" aria-busy="true">
      <p className="text-sm font-medium text-ink">Cargando catálogo…</p>
      <div className="mt-6 flex flex-col gap-4" aria-hidden="true">
        <div className="h-8 w-48 rounded-lg bg-surface-soft" />
        <div className="h-4 w-full max-w-[52ch] rounded bg-surface-soft" />
        <div className="h-4 w-2/3 max-w-[38ch] rounded bg-surface-soft" />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="overflow-hidden rounded-card border border-line bg-surface">
              <div className="aspect-4/3 bg-surface-soft" />
              <div className="flex flex-col gap-2 p-3.5">
                <div className="h-4 w-2/3 rounded bg-surface-soft" />
                <div className="h-3 w-full rounded bg-surface-soft" />
                <div className="h-3 w-4/5 rounded bg-surface-soft" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function PublicCatalogScreen({ slug }: PublicCatalogScreenProps) {
  const [state, setState] = useState<State>(() =>
    isValidCatalogSlug(slug) ? { status: 'loading' } : { status: 'invalid' },
  )
  const [reloadKey, setReloadKey] = useState(0)
  const [contactError, setContactError] = useState<string>()
  const [footerLinkError, setFooterLinkError] = useState<string>()

  useEffect(() => {
    if (!isValidCatalogSlug(slug)) return
    let active = true
    void fetchPublicCatalog(slug)
      .then((response) => {
        if (active) setState({ status: 'ready', catalog: parsePublicCatalog(response) })
      })
      .catch((error: unknown) => {
        if (!active) return
        const failure = publicCatalogErrorState(error)
        if (failure.status === 'error') {
          setState({ status: 'error', message: failure.message, retryable: failure.retryable })
        } else {
          setState({ status: failure.status })
        }
      })
    return () => {
      active = false
    }
  }, [slug, reloadKey])

  const businessName = state.status === 'ready' ? state.catalog.catalog.businessName : ''
  useEffect(() => {
    const previous = document.title
    if (businessName) document.title = catalogDocumentTitle(businessName)
    return () => {
      document.title = previous
    }
  }, [businessName])

  async function openQvaTools() {
    setFooterLinkError(undefined)
    try {
      await openExternalLink(QVATOOLS_URL)
    } catch {
      setFooterLinkError('No pudimos abrir el enlace. Intenta de nuevo.')
    }
  }

  if (state.status === 'loading') {
    return <LoadingState />
  }

  if (state.status !== 'ready') {
    return (
      <div className="min-h-svh bg-page app-gutter" role="alert">
        <ErrorState
          state={state}
          onRetry={() => {
            setContactError(undefined)
            setState({ status: 'loading' })
            setReloadKey((previous) => previous + 1)
          }}
        />
      </div>
    )
  }

  const { catalog } = state.catalog
  const whatsapp = catalogWhatsAppLink(catalog.contactWhatsapp, catalog.businessName)

  async function handleContact(productName?: string) {
    const link = catalogWhatsAppLink(catalog.contactWhatsapp, catalog.businessName, productName)
    if (!link) {
      setContactError('Este catálogo no tiene un número de WhatsApp válido.')
      return
    }
    setContactError(undefined)
    try {
      await openExternalLink(link)
    } catch {
      setContactError('No pudimos abrir WhatsApp. Intenta de nuevo.')
    }
  }

  return (
    <div className="min-h-svh bg-page">
      <main className="app-gutter mx-auto flex w-full max-w-5xl flex-col gap-6 py-8">
        <header className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[1.75rem] leading-tight font-bold tracking-[-0.03em] text-ink">
              {catalog.businessName}
            </h1>
            {catalog.description ? (
              <p className="max-w-[62ch] text-base leading-relaxed text-muted">
                {catalog.description}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium tabular text-ink">
              <Clock size={14} aria-hidden="true" />
              Vigente hasta {expiresLabel(state.catalog.expiresAt)}
            </span>
            <span className="text-xs text-muted">Precios en {catalog.currency}</span>
          </div>
        </header>

        <CatalogProductGrid
          catalog={catalog}
          onContact={whatsapp ? (productName) => void handleContact(productName) : undefined}
          emptyMessage="Este catálogo aún no tiene productos"
        />
      </main>
      <footer className="mx-auto w-full max-w-5xl app-gutter pb-8">
        {whatsapp ? (
          <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-base font-bold tracking-tight text-ink">
                ¿Te interesa algo de {catalog.businessName}?
              </p>
              <p className="mt-1 text-sm text-muted">Escríbenos y te respondemos por WhatsApp.</p>
            </div>
            <div className="flex flex-col items-start gap-2">
              <Button
                variant="primary"
                onClick={() => void handleContact()}
                icon={<MessageCircle size={17} aria-hidden="true" />}
              >
                Escríbenos
              </Button>
              <p role="status" className={contactError ? 'text-xs text-danger' : 'sr-only'}>
                {contactError ?? 'Estado del contacto'}
              </p>
            </div>
          </div>
        ) : null}
        <p className="mt-6 text-xs text-muted">
          Generado con{' '}
          <a
            href={QVATOOLS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-brand underline decoration-brand/40 underline-offset-2 hover:decoration-brand"
            onClick={(event) => {
              event.preventDefault()
              void openQvaTools()
            }}
          >
            QvaTools
          </a>{' '}
          · Catálogo público
        </p>
        {footerLinkError ? (
          <p role="alert" className="mt-2 text-xs text-danger">
            {footerLinkError}
          </p>
        ) : null}
      </footer>
    </div>
  )
}
