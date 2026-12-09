import { ImageOff, MessageCircle } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { isCatalogImage } from '../lib/image'
import { groupCatalogProducts } from '../lib/catalog'
import type { Catalog } from '../types'
import { tryParseDecimal } from '../../../lib/money/decimal'
import { formatMoneyWithCode } from '../../../lib/money/format'

interface CatalogProductGridProps {
  catalog: Catalog
  onContact?: (productName: string) => void
}

export function CatalogProductGrid({ catalog, onContact }: CatalogProductGridProps) {
  const groups = groupCatalogProducts(catalog.products)

  if (groups.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line bg-surface-soft px-4 py-6 text-center text-sm text-muted">
        Añade productos para ver cómo se verá tu catálogo.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group, index) => (
        <section
          key={group.category ?? `sin-categoria-${index}`}
          className="flex flex-col gap-4 border-t border-line pt-6 first:border-0 first:pt-0"
        >
          <h2 className="text-base font-bold tracking-tight text-ink">
            {group.category ?? 'Otros productos'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.products.map((product) => {
              const price = tryParseDecimal(product.price)
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-card border border-line bg-surface"
                >
                  {isCatalogImage(product.image) ? (
                    <img
                      src={product.image}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[4/3] w-full object-cover bg-surface-soft"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] w-full items-center justify-center bg-surface-soft text-muted">
                      <ImageOff size={28} strokeWidth={1.6} aria-hidden="true" />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col gap-1 p-3.5">
                    <h3 className="text-sm font-semibold text-ink">{product.name}</h3>
                    {product.description ? (
                      <p className="line-clamp-3 text-xs leading-relaxed text-muted">
                        {product.description}
                      </p>
                    ) : null}
                    <div className="mt-auto flex flex-col gap-3 pt-3">
                      <p className="text-sm font-semibold tabular text-positive">
                        {price ? formatMoneyWithCode(price, catalog.currency) : '—'}
                      </p>
                      {onContact ? (
                        <Button
                          variant="primary"
                          size="md"
                          fullWidth
                          icon={<MessageCircle size={16} aria-hidden="true" />}
                          onClick={() => onContact(product.name)}
                        >
                          Consultar este producto
                        </Button>
                      ) : null}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
