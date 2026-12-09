import type { Catalog } from '../types'
import { CatalogProductGrid } from './CatalogProductGrid'

interface CatalogPreviewProps {
  catalog: Catalog
}

export function CatalogPreview({ catalog }: CatalogPreviewProps) {
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-1.5">
        <h2 className="text-xl font-bold tracking-[-0.02em] text-ink">
          {catalog.businessName || 'Tu negocio'}
        </h2>
        {catalog.description ? (
          <p className="text-sm leading-relaxed text-muted">{catalog.description}</p>
        ) : null}
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="rounded-full bg-brand-soft px-2.5 py-1 font-medium text-brand">
            {catalog.currency}
          </span>
          {catalog.contactWhatsapp ? <span>{catalog.contactWhatsapp}</span> : null}
        </p>
      </header>
      <CatalogProductGrid catalog={catalog} />
    </div>
  )
}
