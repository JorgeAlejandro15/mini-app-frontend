import { useId, useState, type ChangeEvent } from 'react'
import { ChevronDown, ImagePlus, Trash2, X } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Field } from '../../../components/ui/Field'
import { TextareaField } from '../../../components/ui/TextareaField'
import { CategoryField } from './CategoryField'
import { currencySymbol, type CurrencyCode } from '../../../lib/money/currency'
import { tryParseDecimal } from '../../../lib/money/decimal'
import { formatMoney } from '../../../lib/money/format'
import {
  CATALOG_PRODUCT_DESCRIPTION_MAX,
  CATALOG_PRODUCT_NAME_MAX,
} from '../constants'
import { isCatalogImage } from '../lib/image'
import type { CatalogProduct, CatalogProductErrors } from '../types'

export type ProductField = 'name' | 'description' | 'price' | 'category'

interface CatalogProductCardProps {
  product: CatalogProduct
  index: number
  currency: CurrencyCode
  errors: CatalogProductErrors | undefined
  touched: Set<string>
  compressing: boolean
  imageError?: string
  onUpdate: (field: ProductField, value: string) => void
  onRemove: () => void
  onImage: (file: File) => void
  onRemoveImage: () => void
}

export function CatalogProductCard({
  product,
  index,
  currency,
  errors,
  touched,
  compressing,
  imageError,
  onUpdate,
  onRemove,
  onImage,
  onRemoveImage,
}: CatalogProductCardProps) {
  const contentId = useId()
  const [open, setOpen] = useState(false)
  const price = tryParseDecimal(product.price)
  const touchedField = (field: ProductField) =>
    touched.has(`product:${product.id}:${field}`)

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (file) onImage(file)
    event.currentTarget.value = ''
  }

  return (
    <article className="rounded-card border border-line bg-surface">
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        aria-controls={contentId}
        className="flex min-h-16 w-full items-center gap-3 rounded-card px-3.5 py-2.5 text-left hover:bg-surface-soft"
      >
        {isCatalogImage(product.image) ? (
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            decoding="async"
            className="size-12 shrink-0 rounded-lg object-cover"
          />
        ) : (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-surface-soft text-muted">
            <ImagePlus size={18} strokeWidth={1.8} aria-hidden="true" />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-semibold text-ink">
            {product.name || `Producto ${index + 1}`}
          </span>
          <span className="text-xs tabular text-muted">
            {price ? formatMoney(price, currency) : 'Sin precio'}
          </span>
        </span>
        <ChevronDown
          size={18}
          strokeWidth={2}
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      <div id={contentId} hidden={!open} className="flex flex-col gap-3 border-t border-line px-3.5 py-3">
        <Field
          label="Nombre"
          value={product.name}
          onValueChange={(value) => onUpdate('name', value)}
          requirement="required"
          inputMode="text"
          maxLength={CATALOG_PRODUCT_NAME_MAX}
          error={touchedField('name') ? errors?.name : undefined}
        />
        <Field
          label="Precio"
          value={product.price}
          onValueChange={(value) => onUpdate('price', value)}
          requirement="required"
          inputMode="decimal"
          suffix={currencySymbol(currency)}
          placeholder="0,00"
          error={touchedField('price') ? errors?.price : undefined}
        />
        <CategoryField
          value={product.category}
          onValueChange={(value) => onUpdate('category', value)}
          requirement="optional"
          error={touchedField('category') ? errors?.category : undefined}
        />
        <TextareaField
          label="Descripción"
          value={product.description}
          onValueChange={(value) => onUpdate('description', value)}
          requirement="optional"
          rows={2}
          maxLength={CATALOG_PRODUCT_DESCRIPTION_MAX}
          error={touchedField('description') ? errors?.description : undefined}
        />

        <label className="flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-line px-3.5 py-2.5 text-sm font-medium text-ink hover:border-brand/50">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={chooseImage}
          />
          <ImagePlus size={18} strokeWidth={2} className="shrink-0 text-brand" aria-hidden="true" />
          {product.image ? 'Cambiar foto' : 'Añadir foto'}
        </label>

        {compressing ? <p className="text-xs text-muted">Comprimiendo…</p> : null}
        {imageError ? <p className="text-xs font-medium text-danger">{imageError}</p> : null}
        {isCatalogImage(product.image) ? (
          <div className="flex items-center gap-3">
            <img
              src={product.image}
              alt={`Foto de ${product.name || `producto ${index + 1}`}`}
              loading="lazy"
              decoding="async"
              className="size-12 rounded-lg object-cover"
            />
            <Button variant="ghost" onClick={onRemoveImage} icon={<X size={16} aria-hidden="true" />}>
              Quitar foto
            </Button>
          </div>
        ) : null}

        <Button
          variant="danger"
          onClick={onRemove}
          icon={<Trash2 size={16} aria-hidden="true" />}
        >
          Eliminar producto
        </Button>
      </div>
    </article>
  )
}
