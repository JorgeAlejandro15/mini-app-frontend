import { useState } from 'react'
import { groupCatalogProducts } from '../lib/catalog'
import type { Catalog, CatalogProduct } from '../types'
import { CatalogImageViewer } from './CatalogImageViewer'
import { CatalogProductItem } from './CatalogProductItem'

interface CatalogProductGridProps {
  catalog: Catalog
  onContact?: (productName: string) => void
  emptyMessage?: string
}

function categoryAnchor(category: string | null): string {
  if (!category) return 'otros-productos'
  const slug = category
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `categoria-${slug}`
}

export function CatalogProductGrid({ catalog, onContact, emptyMessage }: CatalogProductGridProps) {
  const [selectedProduct, setSelectedProduct] = useState<CatalogProduct | null>(null)
  const groups = groupCatalogProducts(catalog.products)

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-surface-soft px-4 py-6 text-center text-sm text-muted">
        {emptyMessage ?? 'Añade productos para ver cómo se verá tu catálogo.'}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.length > 1 ? (
        <nav aria-label="Categorías" className="flex flex-wrap gap-2">
          {groups.map((group) => (
            <a
              key={categoryAnchor(group.category)}
              href={`#${categoryAnchor(group.category)}`}
              className="inline-flex min-h-12 items-center rounded-full border border-line bg-surface px-4 text-xs font-medium text-brand underline decoration-brand/40 underline-offset-2"
            >
              {group.category ?? 'Otros productos'}
            </a>
          ))}
        </nav>
      ) : null}
      {groups.map((group, index) => (
        <section
          key={group.category ?? `sin-categoria-${index}`}
          id={categoryAnchor(group.category)}
          className={`flex scroll-mt-24 flex-col gap-4 ${
            index === 0 ? '' : 'border-t border-line pt-6'
          }`}
        >
          <h2 className="text-base font-bold tracking-tight text-ink">
            {group.category ?? 'Otros productos'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.products.map((product) => (
              <CatalogProductItem
                key={product.id}
                product={product}
                currency={catalog.currency}
                onContact={onContact}
                onImageClick={() => setSelectedProduct(product)}
              />
            ))}
          </div>
        </section>
      ))}
      <CatalogImageViewer product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  )
}
