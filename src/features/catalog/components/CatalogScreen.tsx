import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { isCurrencyCode } from '../../../lib/money/currency'
import { deliverText } from '../../../lib/delivery/deliver'
import { messageForDeliveryError } from '../../../lib/delivery/errors'
import { clearProductsCache, fetchProducts } from '../../../lib/api/products'
import type { Product, ProductId } from '../../../lib/api/types'
import { InfoPopover } from '../../../components/ui/InfoPopover'
import { Button } from '../../../components/ui/Button'
import { PurchaseSheet } from '../../../components/payments/PurchaseSheet'
import {
  getPermissionsSnapshot,
  isPermissionsReady,
  removePermission,
} from '../../../lib/permissions/store'
import { getCatalogEntitlement, useCatalogEntitlement } from '../../../lib/permissions/catalog'
import { resetPublishedCatalog, setPublishedCatalog, usePublishedCatalog } from '../lib/publishedStore'
import { syncCatalogProducts } from '../../../lib/session/reusableProducts'
import { publishCatalog } from '../../../lib/api/catalogs'
import {
  catalogSizeBytes,
  hasCatalogErrors,
  toCatalogPayload,
  validateCatalog,
} from '../lib/catalog'
import {
  addCatalogProduct,
  getCatalogDraft,
  removeCatalogProduct,
  replaceCatalogDraft,
  resetCatalogDraft,
  updateCatalog,
  updateCatalogProduct,
  useCatalogDraft,
} from '../lib/draftStore'
import { compressImage } from '../lib/image'
import { exportCatalogJson, importCatalogJson } from '../lib/importExport'
import { catalogPrimaryAction, catalogPublishFailure, catalogReusableProducts } from '../lib/publish'
import { CatalogEditor } from './CatalogEditor'
import { CatalogPreview } from './CatalogPreview'
import { CatalogResult } from './CatalogResult'
import type { BusinessField } from './CatalogBusinessForm'
import type { ProductField } from './CatalogProductCard'

type Tab = 'edit' | 'preview'

const TABS: readonly Tab[] = ['edit', 'preview']
const CATALOG_PRODUCT_IDS: ProductId[] = ['catalog-30d', 'catalog-90d']

export function CatalogScreen() {
  const catalog = useCatalogDraft()
  const entitlement = useCatalogEntitlement()
  const published = usePublishedCatalog()
  const [tab, setTab] = useState<Tab>('edit')
  const [touched, setTouched] = useState<Set<string>>(new Set())
  const [imageErrors, setImageErrors] = useState<Record<string, string>>({})
  const [importStatus, setImportStatus] = useState<string>()
  const [importError, setImportError] = useState<string>()
  const [products, setProducts] = useState<Product[]>([])
  const [productsStatus, setProductsStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [productsNonce, setProductsNonce] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string>()
  const [publishRetryable, setPublishRetryable] = useState(false)
  const [justPurchased, setJustPurchased] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [compressing, setCompressing] = useState<Set<string>>(new Set())

  const mountedRef = useRef(true)
  const publishingRef = useRef(false)
  const exportingRef = useRef(false)
  const imageSeqRef = useRef(new Map<string, number>())
  const compressionCountsRef = useRef(new Map<string, number>())

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const errors = useMemo(() => validateCatalog(catalog), [catalog])
  const sizeBytes = useMemo(() => catalogSizeBytes(catalog), [catalog])

  useEffect(() => {
    let active = true
    void fetchProducts()
      .then((list) => {
        if (active) {
          setProducts(list)
          setProductsStatus('ready')
        }
      })
      .catch(() => {
        if (active) setProductsStatus('error')
      })
    return () => {
      active = false
    }
  }, [productsNonce])

  // El aviso de «catálogo anterior sigue público» sólo tiene sentido hasta el siguiente cambio.
  useEffect(() => {
    if (notice && touched.size > 0) setNotice(undefined)
  }, [notice, touched])

  const valid = !hasCatalogErrors(errors)
  const importBusy = compressing.size > 0
  const buyableProducts = products.filter((product) =>
    CATALOG_PRODUCT_IDS.includes(product.id),
  )
  const canBuy = buyableProducts.length > 0
  const initialProductId: ProductId = buyableProducts.some((product) => product.id === 'catalog-30d')
    ? 'catalog-30d'
    : 'catalog-90d'

  const action = catalogPrimaryAction({
    status: entitlement.status,
    valid,
    busy: publishing,
    compressing: importBusy,
    days: entitlement.days,
    hasProducts: catalog.products.length > 0,
    canBuy,
  })

  function activateTab(next: Tab) {
    setTab(next)
    document.getElementById(`catalog-tab-${next}`)?.focus()
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, value: Tab) {
    const index = TABS.indexOf(value)
    let next: Tab | undefined
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = TABS[(index + 1) % TABS.length]
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = TABS[(index - 1 + TABS.length) % TABS.length]
    } else if (event.key === 'Home') {
      next = TABS[0]
    } else if (event.key === 'End') {
      next = TABS[TABS.length - 1]
    }
    if (next === undefined) return
    event.preventDefault()
    activateTab(next)
  }

  function retryProducts() {
    clearProductsCache()
    setProductsNonce((previous) => previous + 1)
  }

  function touch(key: string) {
    setTouched((previous) => new Set(previous).add(key))
  }

  function updateBusiness(field: BusinessField, value: string) {
    touch(field)
    if (field === 'currency') {
      if (isCurrencyCode(value)) updateCatalog({ currency: value })
    } else {
      updateCatalog({ [field]: value })
    }
  }

  function updateProduct(id: string, field: ProductField, value: string) {
    touch(`product:${id}:${field}`)
    updateCatalogProduct(id, { [field]: value })
  }

  function beginCompression(id: string): number {
    const seq = (imageSeqRef.current.get(id) ?? 0) + 1
    imageSeqRef.current.set(id, seq)
    compressionCountsRef.current.set(id, (compressionCountsRef.current.get(id) ?? 0) + 1)
    setCompressing(new Set(compressionCountsRef.current.keys()))
    return seq
  }

  function endCompression(id: string): void {
    const remaining = (compressionCountsRef.current.get(id) ?? 1) - 1
    if (remaining > 0) compressionCountsRef.current.set(id, remaining)
    else compressionCountsRef.current.delete(id)
    if (mountedRef.current) setCompressing(new Set(compressionCountsRef.current.keys()))
  }

  function removeProduct(id: string) {
    if (publishingRef.current) return
    imageSeqRef.current.set(id, (imageSeqRef.current.get(id) ?? 0) + 1)
    removeCatalogProduct(id)
    setTouched((previous) =>
      new Set([...previous].filter((key) => !key.startsWith(`product:${id}:`))),
    )
    setImageErrors((previous) => {
      const next = { ...previous }
      delete next[id]
      return next
    })
  }

  async function changeImage(id: string, file: File) {
    if (publishingRef.current || !mountedRef.current) return
    const seq = beginCompression(id)
    setImageErrors((previous) => ({ ...previous, [id]: '' }))
    try {
      const image = await compressImage(file)
      if (!mountedRef.current || imageSeqRef.current.get(id) !== seq) return
      if (!getCatalogDraft().products.some((item) => item.id === id)) return
      updateCatalogProduct(id, { image })
      setImportError(undefined)
    } catch (error) {
      if (!mountedRef.current || imageSeqRef.current.get(id) !== seq) return
      setImageErrors((previous) => ({
        ...previous,
        [id]: error instanceof Error ? error.message : 'No pudimos leer la foto.',
      }))
    } finally {
      endCompression(id)
    }
  }

  function removeImage(id: string) {
    if (publishingRef.current || (compressionCountsRef.current.get(id) ?? 0) > 0) return
    imageSeqRef.current.set(id, (imageSeqRef.current.get(id) ?? 0) + 1)
    updateCatalogProduct(id, { image: undefined })
    setImageErrors((previous) => {
      const next = { ...previous }
      delete next[id]
      return next
    })
  }

  function handleImportText(text: string) {
    if (publishingRef.current || compressionCountsRef.current.size > 0) return
    setImportError(undefined)
    setImportStatus(undefined)
    try {
      replaceCatalogDraft(importCatalogJson(text))
      setTouched(new Set())
      setImageErrors({})
      imageSeqRef.current.clear()
      compressionCountsRef.current.clear()
      setCompressing(new Set())
      setImportStatus('Catálogo importado.')
      setPublishError(undefined)
      setPublishRetryable(false)
      setNotice(undefined)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'No pudimos importar el archivo.')
    }
  }

  async function handleExport() {
    if (!valid || importBusy || publishingRef.current || exportingRef.current) return
    exportingRef.current = true
    setImportError(undefined)
    setImportStatus('Preparando respaldo…')
    try {
      const outcome = await deliverText(
        exportCatalogJson(catalog),
        'catalogo-borrador.json',
        'application/json',
      )
      setImportStatus(
        outcome === 'opened' ? 'Respaldo listo en tu navegador.' : 'Respaldo descargado.',
      )
    } catch (error) {
      setImportStatus(undefined)
      setImportError(messageForDeliveryError(error))
    } finally {
      exportingRef.current = false
    }
  }

  async function publish() {
    if (publishingRef.current) return
    const snapshot = getCatalogDraft()
    if (snapshot.products.length < 1 || hasCatalogErrors(validateCatalog(snapshot))) return
    if (compressionCountsRef.current.size > 0) return
    const current = getCatalogEntitlement(getPermissionsSnapshot(), isPermissionsReady())
    if (current.status !== 'granted' || !current.token || !current.orderId) return
    const { token, orderId } = current
    publishingRef.current = true
    setPublishError(undefined)
    setPublishRetryable(false)
    setPublishing(true)
    try {
      const result = await publishCatalog(token, toCatalogPayload(snapshot))
      setPublishedCatalog({ result, catalog: snapshot })
      removePermission(orderId)
      syncCatalogProducts(catalogReusableProducts(snapshot))
      if (mountedRef.current) {
        setJustPurchased(false)
        setNotice(undefined)
      }
    } catch (error) {
      const failure = catalogPublishFailure(error)
      if (failure.removePermission) removePermission(orderId)
      if (mountedRef.current) {
        // No mezclar «pago confirmado» con un fallo de publicación posterior.
        setJustPurchased(false)
        setPublishError(failure.message)
        setPublishRetryable(failure.canRetry)
      }
    } finally {
      publishingRef.current = false
      if (mountedRef.current) setPublishing(false)
    }
  }

  function createAnother() {
    imageSeqRef.current.clear()
    compressionCountsRef.current.clear()
    setCompressing(new Set())
    resetPublishedCatalog()
    resetCatalogDraft()
    setTab('edit')
    setTouched(new Set())
    setImageErrors({})
    setImportStatus(undefined)
    setImportError(undefined)
    setPublishError(undefined)
    setPublishRetryable(false)
    setJustPurchased(false)
    setNotice('El catálogo anterior sigue público hasta su caducidad.')
  }

  if (published) {
    return <CatalogResult snapshot={published} onCreateAnother={createAnother} />
  }

  return (
    <div className="view-enter app-gutter mx-auto flex w-full max-w-xl flex-col gap-4 pt-6 pb-[calc(var(--nav-h)+1rem)]">
      <header className="flex flex-col gap-1.5">
        <h1 className="text-[1.5rem] leading-tight font-bold tracking-[-0.03em] text-ink">
          Catálogo QR
        </h1>
        <p className="text-[15px] text-muted">
          Prepara tus productos y compártelos con un enlace y un QR.
        </p>
        {notice ? (
          <p role="status" className="text-xs text-positive">
            {notice}
          </p>
        ) : null}
      </header>

      <div
        role="tablist"
        aria-label="Vistas del catálogo"
        aria-orientation="horizontal"
        className="flex gap-2"
      >
        {TABS.map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`catalog-tab-${value}`}
            aria-controls={`catalog-panel-${value}`}
            aria-selected={tab === value}
            tabIndex={tab === value ? 0 : -1}
            onKeyDown={(event) => onTabKeyDown(event, value)}
            onClick={() => setTab(value)}
            className={`min-h-12 flex-1 rounded-xl border px-4 text-sm font-semibold transition-colors ${
              tab === value
                ? 'border-brand bg-brand-soft text-brand'
                : 'border-line bg-surface text-muted hover:border-brand/50'
            }`}
          >
            {value === 'edit' ? 'Editar' : 'Vista previa'}
          </button>
        ))}
      </div>

      <div
        role="tabpanel"
        id="catalog-panel-edit"
        aria-labelledby="catalog-tab-edit"
        tabIndex={-1}
        hidden={tab !== 'edit'}
      >
        <CatalogEditor
          catalog={catalog}
          errors={errors}
          sizeBytes={sizeBytes}
          touched={touched}
          compressing={compressing}
          imageErrors={imageErrors}
          importStatus={importStatus}
          importError={importError}
          importBusy={importBusy}
          disabled={publishing}
          onBusinessChange={updateBusiness}
          onAddProduct={() => addCatalogProduct()}
          onUpdateProduct={updateProduct}
          onRemoveProduct={removeProduct}
          onImage={changeImage}
          onRemoveImage={removeImage}
          onImportText={handleImportText}
          onImportError={setImportError}
          onExport={() => void handleExport()}
        />
      </div>
      <div
        role="tabpanel"
        id="catalog-panel-preview"
        aria-labelledby="catalog-tab-preview"
        tabIndex={-1}
        hidden={tab !== 'preview'}
      >
        <CatalogPreview catalog={catalog} />
      </div>

      <div className="sticky bottom-(--nav-h) z-20 -mx-4 flex flex-col gap-2 border-t border-line bg-surface/95 px-4 py-3 shadow-[0_-6px_18px_-14px_rgba(16,26,44,0.5)] backdrop-blur-sm">
        {justPurchased ? (
          <p role="status" className="text-xs font-medium text-positive">
            Pago confirmado. Ya puedes publicar.
          </p>
        ) : null}
        {publishError ? (
          <div role="alert" className="flex flex-wrap items-center gap-x-2">
            <p className="text-xs font-medium text-danger">{publishError}</p>
            {publishRetryable ? (
              <button
                type="button"
                onClick={() => void publish()}
                className="min-h-12 text-xs font-semibold text-brand underline-offset-2 hover:underline"
              >
                Reintentar publicación
              </button>
            ) : null}
          </div>
        ) : null}
        {productsStatus === 'error' ? (
          <div role="alert" className="flex flex-wrap items-center gap-x-2">
            <p className="text-xs font-medium text-danger">No pudimos cargar los precios.</p>
            <button
              type="button"
              onClick={retryProducts}
              className="min-h-12 text-xs font-semibold text-brand underline-offset-2 hover:underline"
            >
              Reintentar
            </button>
          </div>
        ) : null}
        {!valid ? (
          <p role="status" className="text-xs leading-relaxed text-muted">
            Faltan datos obligatorios. Revisa los campos marcados antes de publicar.
          </p>
        ) : null}
        <p className="text-xs leading-relaxed text-muted">
          El catálogo será público, incluido el WhatsApp si lo añadiste.
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="lg"
            fullWidth
            disabled={action.disabled}
            onClick={() => (action.opensSheet ? setSheetOpen(true) : void publish())}
          >
            {action.label}
          </Button>
          <InfoPopover
            label="Por qué el QR y el PDF están bloqueados"
            text="El QR y el PDF se habilitan cuando el servidor confirma la publicación"
            preferredSide="top"
          />
        </div>
      </div>

      {sheetOpen && canBuy ? (
        <PurchaseSheet
          open
          products={buyableProducts}
          initialProductId={initialProductId}
          onClose={() => setSheetOpen(false)}
          onPurchased={() => {
            setSheetOpen(false)
            setPublishError(undefined)
            setPublishRetryable(false)
            setJustPurchased(true)
          }}
        />
      ) : null}
    </div>
  )
}
