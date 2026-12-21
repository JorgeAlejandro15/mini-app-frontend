import { Plus } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { InfoPopover } from '../../../components/ui/InfoPopover'
import { CATALOG_MAX_BYTES, CATALOG_MAX_PRODUCTS } from '../constants'
import { formatCatalogSize, hasCatalogErrors } from '../lib/catalog'
import type { Catalog, CatalogValidationErrors } from '../types'
import { CatalogBackup } from './CatalogBackup'
import { CatalogBusinessForm, type BusinessField } from './CatalogBusinessForm'
import { CatalogProductCard, type ProductField } from './CatalogProductCard'

interface CatalogEditorProps {
  catalog: Catalog
  errors: CatalogValidationErrors
  sizeBytes: number
  touched: Set<string>
  compressing: Set<string>
  imageErrors: Record<string, string>
  importStatus?: string
  importError?: string
  importBusy: boolean
  disabled?: boolean
  onBusinessChange: (field: BusinessField, value: string) => void
  onAddProduct: () => void
  onUpdateProduct: (id: string, field: ProductField, value: string) => void
  onRemoveProduct: (id: string) => void
  onImage: (id: string, file: File) => void
  onRemoveImage: (id: string) => void
  onImportText: (text: string) => void
  onImportError: (message: string) => void
  onExport: () => void
}

export function CatalogEditor({
  catalog,
  errors,
  sizeBytes,
  touched,
  compressing,
  imageErrors,
  importStatus,
  importError,
  importBusy,
  disabled = false,
  onBusinessChange,
  onAddProduct,
  onUpdateProduct,
  onRemoveProduct,
  onImage,
  onRemoveImage,
  onImportText,
  onImportError,
  onExport,
}: CatalogEditorProps) {
  const full = catalog.products.length >= CATALOG_MAX_PRODUCTS
  const tooLarge = sizeBytes > CATALOG_MAX_BYTES

  return (
    <fieldset
      disabled={disabled}
      aria-busy={disabled}
      className="m-0 min-w-0 flex flex-col gap-5 border-0 p-0"
    >
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold tracking-tight text-ink">Negocio</h2>
        <CatalogBusinessForm
          catalog={catalog}
          errors={errors}
          touched={touched}
          onFieldChange={onBusinessChange}
        />
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold tracking-tight text-ink">Productos</h2>
          <span className="text-xs tabular text-muted">
            {catalog.products.length} de {CATALOG_MAX_PRODUCTS}
          </span>
        </div>
        <p className={`text-xs tabular ${tooLarge ? 'font-medium text-danger' : 'text-muted'}`}>
          {formatCatalogSize(sizeBytes)} de 5 MB
        </p>
        <div className="flex flex-col gap-2.5">
          {catalog.products.map((product, index) => (
            <CatalogProductCard
              key={product.id}
              product={product}
              index={index}
              currency={catalog.currency}
              errors={errors.items[product.id]}
              touched={touched}
              compressing={compressing.has(product.id)}
              imageError={imageErrors[product.id]}
              onUpdate={(field, value) => onUpdateProduct(product.id, field, value)}
              onRemove={() => onRemoveProduct(product.id)}
              onImage={(file) => onImage(product.id, file)}
              onRemoveImage={() => onRemoveImage(product.id)}
            />
          ))}
        </div>
        <Button
          variant="secondary"
          onClick={onAddProduct}
          disabled={full}
          icon={<Plus size={16} aria-hidden="true" />}
        >
          {full ? 'Límite de 20 productos' : 'Añadir producto'}
        </Button>
        {errors.products ? <p className="text-xs font-medium text-danger">{errors.products}</p> : null}
        <p className="flex items-start gap-2 text-xs leading-relaxed text-muted">
          <InfoPopover
            label="Por qué hay un límite"
            text="El catálogo público debe cargar rápido: hasta 20 productos y 5 MB contando las fotos."
          />
          <span>Las fotos se comprimen en tu dispositivo antes de añadirse.</span>
        </p>
      </section>

      <CatalogBackup
        canExport={!tooLarge && !hasCatalogErrors(errors)}
        busy={importBusy}
        status={importStatus}
        error={importError}
        onExport={onExport}
        onImportText={onImportText}
        onImportError={onImportError}
      />
    </fieldset>
  )
}
