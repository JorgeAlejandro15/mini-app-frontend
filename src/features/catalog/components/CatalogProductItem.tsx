import { useId, useState } from 'react'
import { ImageOff, Maximize2, MessageCircle } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { formatMoneyWithCode } from '../../../lib/money/format'
import { validCatalogPrice } from '../lib/catalog'
import { isCatalogImage } from '../lib/image'
import type { CurrencyCode } from '../../../lib/money/currency'
import type { CatalogProduct } from '../types'

interface CatalogProductItemProps {
  product: CatalogProduct
  currency: CurrencyCode
  onImageClick: () => void
  onContact?: (productName: string) => void
}

export function CatalogProductItem({
  product,
  currency,
  onImageClick,
  onContact,
}: CatalogProductItemProps) {
  const [expanded, setExpanded] = useState(false)
  const descriptionId = useId()
  const price = validCatalogPrice(product.price)
  const canExpand = product.description.length > 140

  return (
    <article className="flex flex-col overflow-hidden rounded-card border border-line bg-surface">
      {isCatalogImage(product.image) ? (
        <button
          type="button"
          onClick={onImageClick}
          aria-label={`Ampliar imagen de ${product.name}`}
          className="relative block w-full cursor-zoom-in touch-manipulation"
        >
          <img
            src={product.image}
            alt=""
            loading="lazy"
            decoding="async"
            className="aspect-4/3 w-full object-contain bg-surface-soft"
          />
          <span className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-[11px] font-medium text-ink">
            <Maximize2 size={12} strokeWidth={2} aria-hidden="true" />
            Ver completa
          </span>
        </button>
      ) : (
        <div className="flex aspect-4/3 w-full items-center justify-center bg-surface-soft text-muted">
          <ImageOff size={28} strokeWidth={1.6} aria-hidden="true" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1 p-3.5">
        <h3 className="text-sm font-semibold text-ink">{product.name}</h3>
        {product.description ? (
          <>
            <p
              id={descriptionId}
              className={`text-xs leading-relaxed text-muted ${expanded || !canExpand ? '' : 'line-clamp-3'}`}
            >
              {product.description}
            </p>
            {canExpand ? (
              <button
                type="button"
                onClick={() => setExpanded((previous) => !previous)}
                aria-expanded={expanded}
                aria-controls={descriptionId}
                className="inline-flex min-h-12 items-center self-start text-xs font-medium text-brand underline decoration-brand/40 underline-offset-2"
              >
                {expanded ? 'Ver menos' : 'Ver más'}
              </button>
            ) : null}
          </>
        ) : null}
        <div className="mt-auto flex flex-col gap-3 pt-3">
          {price ? (
            <p className="text-sm font-semibold tabular text-positive-ink">
              {formatMoneyWithCode(price, currency)}
            </p>
          ) : (
            <p className="text-sm text-muted">Precio a consultar</p>
          )}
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
}
