import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Download, MessageCircle, Package, ReceiptText, UserRound } from 'lucide-react'
import { PurchaseSheet } from '../../../components/payments/PurchaseSheet'
import { Button } from '../../../components/ui/Button'
import { Disclosure } from '../../../components/ui/Disclosure'
import { Field } from '../../../components/ui/Field'
import { InfoPopover } from '../../../components/ui/InfoPopover'
import { SelectField } from '../../../components/ui/SelectField'
import { TextareaField } from '../../../components/ui/TextareaField'
import { clearProductsCache, fetchProducts } from '../../../lib/api/products'
import type { Product } from '../../../lib/api/types'
import { createId } from '../../../lib/id'
import { currencySymbol, CURRENCIES } from '../../../lib/money/currency'
import { formatMoneyWithCode } from '../../../lib/money/format'
import { deliverBytes, type DeliveryOutcome } from '../../../lib/delivery/deliver'
import { messageForDeliveryError } from '../../../lib/delivery/errors'
import { consumeQuoteGrant, removePermission } from '../../../lib/permissions/store'
import { isDefinitivePermissionError } from '../../../lib/payments/errors'
import { useQuoteEntitlement } from '../../../lib/permissions/quote'
import type { ReusableProduct } from '../../../lib/session/reusableProducts'
import { consumeGrant } from '../../../lib/api/payments'
import { canAddQuoteItem, createEmptyQuote, createQuoteItem } from '../constants'
import { calculateQuote, validateQuote } from '../lib/calculate'
import { countQuoteErrors, omittedLinesLabel, quoteAction } from '../lib/action'
import { formatQuotePriceLabel, quoteProductsStatus } from '../lib/catalog'
import { nextDownloadRequestId } from '../lib/download'
import { nextQuoteField } from '../lib/focus'
import { getQuoteDraft, setQuoteDraft } from '../lib/quoteDraft'
import { changeCurrency, hasQuoteChanges, withSuggestedConditions } from '../lib/quoteState'
import { canIncludeUsd } from '../lib/document'
import { openWhatsApp } from '../lib/share'
import type { Quote, QuoteClient, QuoteItem, QuoteSeller } from '../types'
import { QuoteItemsEditor } from './QuoteItemsEditor'
import { QuotePreview } from './QuotePreview'
import { ReusableProductsPicker } from './ReusableProductsPicker'
import { SellerClientForm } from './SellerClientForm'

type ItemField = Exclude<keyof QuoteItem, 'id'>
type CatalogStatus = 'loading' | 'ready' | 'error'
type PriceIssue = 'offline' | 'no-product' | null

const RATE_LABEL = 'Tasa de cambio'

export function QuoteScreen() {
  const [quote, setQuote] = useState<Quote>(() => getQuoteDraft() ?? createEmptyQuote())
  const [includeUsd, setIncludeUsd] = useState(false)
  const effectiveIncludeUsd = includeUsd && canIncludeUsd(quote)
  const [hasClient, setHasClient] = useState(() =>
    Boolean(
      quote.client.name ||
        quote.client.company ||
        quote.client.address ||
        quote.client.phone ||
        quote.client.email,
    ),
  )
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([])
  const [catalogStatus, setCatalogStatus] = useState<CatalogStatus>('loading')
  const [priceIssue, setPriceIssue] = useState<PriceIssue>(null)
  const [catalogAttempt, setCatalogAttempt] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [justPurchased, setJustPurchased] = useState(false)
  const [downloadError, setDownloadError] = useState<string | undefined>()
  const [downloading, setDownloading] = useState(false)
  const [downloadOutcome, setDownloadOutcome] = useState<DeliveryOutcome>()
  const [consumeRequestId, setConsumeRequestId] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ item: QuoteItem; index: number } | null>(null)
  const [rateOpen, setRateOpen] = useState(false)
  const [rateNotice, setRateNotice] = useState(false)
  const [conditionsOpen, setConditionsOpen] = useState(false)
  const undoTimer = useRef<number | null>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const rateRef = useRef<HTMLInputElement>(null)

  const entitlement = useQuoteEntitlement()
  const errors = validateQuote(quote)
  const errorCount = countQuoteErrors(errors)
  const calculation = useMemo(() => calculateQuote(quote), [quote])
  const omittedCount = Math.max(0, quote.items.length - calculation.lines.length)
  const buyableProducts = catalogProducts.filter((item) => item.id === 'quote' || item.id === 'quote-pack-5')
  const priceText = formatQuotePriceLabel(catalogProducts)
  const headerPrice =
    priceIssue === 'offline'
      ? 'No pudimos conectar con el servidor. Tu trabajo sigue aquí.'
      : priceIssue === 'no-product'
        ? 'El precio de la cotización no está disponible. Tu trabajo sigue aquí.'
        : catalogStatus === 'loading'
          ? 'Consultando precio…'
          : priceText ?? 'No pudimos consultar el precio.'
  const action = quoteAction({
    status: entitlement.status,
    errorCount,
    catalogStatus,
    hasProducts: buyableProducts.some((item) => item.id === 'quote'),
    remaining: entitlement.remaining,
  })
  const shareDisabled = calculation.lines.length === 0
  const shareWarning = shareDisabled
    ? 'No se puede compartir: completa al menos un producto.'
    : omittedLinesLabel(omittedCount)
  const hasUnsaved = hasQuoteChanges(quote)

  const help =
    entitlement.status === 'checking'
      ? {
          label: 'Qué estamos comprobando',
          text: 'Verificamos tu pago con QvaPay. No cierres la app mientras termina.',
        }
      : errorCount > 0
        ? {
            label: 'Qué datos faltan',
            text: 'Revisa los campos marcados. Al pulsar «Revisar datos» te llevamos al primero.',
          }
        : entitlement.status === 'granted'
          ? {
              label: 'Cómo funciona la descarga',
              text: 'Cada PDF consume una cotización de tu permiso.',
            }
          : catalogStatus === 'error'
            ? {
                label: 'Por qué no hay precio',
                text: 'El importe lo fija el servidor. Reintentar vuelve a consultarlo.',
              }
            : {
                label: 'Cómo desbloquear la descarga',
                text: 'Paga con QvaPay; el servidor confirma el pago y emite el permiso. Solo entonces se habilita el PDF.',
              }

  useEffect(() => {
    let active = true
    void fetchProducts()
      .then((list) => {
        if (!active) return
        setCatalogProducts(list)
        setCatalogStatus(quoteProductsStatus(list))
        setPriceIssue(list.some((item) => item.id === 'quote') ? null : 'no-product')
      })
      .catch(() => {
        if (!active) return
        setCatalogProducts([])
        setCatalogStatus('error')
        setPriceIssue('offline')
      })
    return () => {
      active = false
    }
  }, [catalogAttempt])

  useEffect(() => {
    setQuoteDraft(quote)
  }, [quote])

  useEffect(() => {
    const element = barRef.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--action-h', `${element.offsetHeight}px`)
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => () => {
    if (undoTimer.current) window.clearTimeout(undoTimer.current)
  }, [])

  useEffect(() => {
    if (!hasUnsaved) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [hasUnsaved])

  const visibleItemErrors = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(errors.items)
          .map(([id, itemErrors]) => [
            id,
            Object.fromEntries(
              Object.entries(itemErrors).filter(([field]) => touched[`${id}.${field}`]),
            ),
          ])
          .filter(([, itemErrors]) => Object.keys(itemErrors as object).length > 0),
      ),
    [errors.items, touched],
  )

  function touch(key: string) {
    setTouched((previous) => ({ ...previous, [key]: true }))
  }

  function touchAll(items: QuoteItem[] = quote.items) {
    setTouched((previous) => {
      const next = { ...previous }
      for (const key of [
        'seller.businessName',
        'globalDiscount',
        'transport',
        'usdRate',
      ]) {
        next[key] = true
      }
      for (const item of items) {
        for (const field of ['description', 'quantity', 'unitPrice', 'discountPercent'] as const) {
          next[`${item.id}.${field}`] = true
        }
      }
      return next
    })
  }

  function focusFirstInvalid() {
    requestAnimationFrame(() => {
      const invalid = document.querySelector<HTMLElement>('[aria-invalid="true"]')
      if (!invalid) return
      const disclosure = invalid.closest('details')
      if (disclosure) disclosure.open = true
      if (typeof invalid.scrollIntoView === 'function') {
        invalid.scrollIntoView({ block: 'center', inline: 'nearest' })
      }
      invalid.focus()
    })
  }

  function handleEditProducts() {
    const items = quote.items.length > 0 ? quote.items : [createQuoteItem()]
    if (quote.items.length === 0) {
      setQuote((previous) => ({ ...previous, items }))
    }
    touchAll(items)
    focusFirstInvalid()
  }

  function handleFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter') return
    const target = event.target as HTMLElement
    if (!(target instanceof HTMLInputElement) && !(target instanceof HTMLSelectElement)) return
    event.preventDefault()
    const fields = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      ),
    )
    nextQuoteField(fields, target)?.focus()
  }

  function updateSeller(field: keyof QuoteSeller, value: string) {
    touch(`seller.${field}`)
    setQuote((previous) => ({ ...previous, seller: { ...previous.seller, [field]: value } }))
  }

  function updateClient(field: keyof QuoteClient, value: string) {
    touch(`client.${field}`)
    setQuote((previous) => ({ ...previous, client: { ...previous.client, [field]: value } }))
  }

  function updateItem(id: string, field: ItemField, value: string) {
    touch(`${id}.${field}`)
    setQuote((previous) => ({
      ...previous,
      items: previous.items.map((item) => (item.id === id ? { ...item, [field]: value } : item)),
    }))
  }

  function clearUndo() {
    if (undoTimer.current) {
      window.clearTimeout(undoTimer.current)
      undoTimer.current = null
    }
    setUndo(null)
  }

  function addItem() {
    if (!canAddQuoteItem(quote.items)) return
    clearUndo()
    setQuote((previous) =>
      canAddQuoteItem(previous.items)
        ? { ...previous, items: [...previous.items, createQuoteItem()] }
        : previous,
    )
  }

  function removeItem(id: string) {
    const index = quote.items.findIndex((item) => item.id === id)
    if (quote.items.length <= 1 || index < 0) return
    clearUndo()
    setUndo({ item: quote.items[index], index })
    undoTimer.current = window.setTimeout(() => setUndo(null), 5000)
    setQuote((previous) => ({
      ...previous,
      items: previous.items.filter((item) => item.id !== id),
    }))
  }

  function undoRemove() {
    if (!undo) return
    const removed = undo
    clearUndo()
    if (!canAddQuoteItem(quote.items)) return
    setQuote((previous) => {
      if (!canAddQuoteItem(previous.items)) return previous
      const items = [...previous.items]
      items.splice(Math.min(removed.index, items.length), 0, removed.item)
      return { ...previous, items }
    })
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(`[data-item-id="${removed.item.id}"] input`)
        ?.focus()
    })
  }

  function addReusableProduct(product: ReusableProduct, unitPrice: string) {
    if (!canAddQuoteItem(quote.items)) return
    clearUndo()
    setQuote((previous) =>
      canAddQuoteItem(previous.items)
        ? {
            ...previous,
            items: [
              ...previous.items,
              { ...createQuoteItem(), description: product.name, unitPrice },
            ],
          }
        : previous,
    )
  }

  function updateCurrency(value: Quote['currency']) {
    setQuote((previous) => changeCurrency(previous, value))
    setIncludeUsd(false)
    setRateNotice(true)
    setRateOpen(true)
  }

  function updateField(field: 'usdRate' | 'globalDiscount' | 'transport' | 'conditions', value: string) {
    touch(field)
    if (field === 'usdRate') {
      setIncludeUsd(false)
      setRateNotice(false)
    }
    setQuote((previous) => ({ ...previous, [field]: value }))
  }

  function retryCatalog() {
    clearProductsCache()
    setCatalogStatus('loading')
    setPriceIssue(null)
    setCatalogAttempt((previous) => previous + 1)
  }

  function editRate() {
    setRateOpen(true)
    requestAnimationFrame(() => rateRef.current?.focus())
  }

  function handlePrimary() {
    switch (action.kind) {
      case 'checking':
        return
      case 'review':
        touchAll()
        focusFirstInvalid()
        return
      case 'retry':
        retryCatalog()
        return
      case 'buy':
        setSheetOpen(true)
        return
      case 'download':
        void downloadPdf()
    }
  }

  async function downloadPdf() {
    if (downloading || entitlement.status !== 'granted' || !entitlement.orderId) return
    setDownloading(true)
    setDownloadOutcome(undefined)
    setDownloadError(undefined)
    setJustPurchased(false)
    const { requestId } = nextDownloadRequestId(consumeRequestId, createId)
    setConsumeRequestId(requestId)

    try {
      const { generateQuotePdf } = await import('../../../lib/pdf/quote')
      const bytes = await generateQuotePdf({ quote, calculation, generatedAt: new Date() })
      const slug =
        quote.seller.businessName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'cotizacion'
      const outcome = await deliverBytes(bytes, `cotizacion-${slug}.pdf`, 'application/pdf')
      const result = await consumeQuoteGrant(entitlement.orderId, (token) =>
        consumeGrant(token, 'quotes', requestId),
      )
      if (!result.consumed) {
        setDownloadError('No pudimos descontar la descarga. Inténtalo de nuevo.')
        return
      }
      setConsumeRequestId(null)
      setDownloadOutcome(outcome)
    } catch (error) {
      if (isDefinitivePermissionError(error)) {
        removePermission(entitlement.orderId)
        setConsumeRequestId(null)
      }
      setDownloadError(messageForDeliveryError(error))
    } finally {
      setDownloading(false)
    }
  }

  const avoidBar = () => {
    const rect = barRef.current?.getBoundingClientRect()
    return rect ? { top: rect.top, bottom: rect.bottom } : null
  }

  return (
    <div className="view-enter mx-auto flex w-full max-w-xl flex-col gap-4 pt-6 pb-[calc(var(--nav-h)+var(--action-h)+1rem)] md:max-w-3xl">
      <div className="app-gutter flex flex-col gap-1.5">
        <h1 className="text-[1.5rem] font-bold tracking-[-0.03em] text-ink">Nueva cotización</h1>
        <p className="text-[15px] text-muted">
          La cotización se genera en tu dispositivo. Tus datos de clientes y productos no se envían al servidor.
        </p>
        <p
          role={priceIssue ? 'alert' : undefined}
          className={`text-xs tabular ${priceIssue ? 'font-medium text-danger' : 'text-muted'}`}
        >
          {headerPrice}
        </p>
        {catalogStatus === 'error' && action.kind !== 'retry' ? (
          <button
            type="button"
            onClick={retryCatalog}
            className="inline-flex min-h-12 items-center text-xs font-semibold text-brand underline"
          >
            Reintentar precio
          </button>
        ) : null}
      </div>

      <form
        noValidate
        onSubmit={(event) => event.preventDefault()}
        onKeyDown={handleFormKeyDown}
        className="app-gutter flex flex-col gap-4"
      >
        <Section id="datos" title="Datos de la cotización" icon={<UserRound size={17} strokeWidth={2} aria-hidden="true" />}>
          <SellerClientForm
            seller={quote.seller}
            client={quote.client}
            hasClient={hasClient}
            sellerError={touched['seller.businessName'] ? errors.seller : undefined}
            onHasClientChange={setHasClient}
            onSellerChange={updateSeller}
            onClientChange={updateClient}
          />
        </Section>

        <Section id="productos" title="Productos" icon={<Package size={17} strokeWidth={2} aria-hidden="true" />}>
          <QuoteItemsEditor
            items={quote.items}
            currency={quote.currency}
            errors={visibleItemErrors}
            onItemChange={updateItem}
            onAdd={addItem}
            onRemove={removeItem}
          >
            <ReusableProductsPicker
              quote={quote}
              onAdd={addReusableProduct}
              onEditRate={editRate}
            />
          </QuoteItemsEditor>
        </Section>

        <Section title="Importes y condiciones" icon={<ReceiptText size={17} strokeWidth={2} aria-hidden="true" />}>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectField
                label="Moneda"
                value={quote.currency}
                options={CURRENCIES.map(({ code, label }) => ({ value: code, label }))}
                requirement="required"
                onChange={updateCurrency}
                hint={
                  quote.items.some((item) => item.unitPrice.trim())
                    ? 'Los precios ya escritos no se convierten al cambiar de moneda.'
                    : undefined
                }
              />
              <Disclosure title={RATE_LABEL} open={rateOpen} onToggle={setRateOpen}>
                {rateNotice ? (
                  <p role="status" className="text-xs leading-relaxed text-muted">
                    La tasa se limpió. Vuelve a escribirla para convertir productos o incluir el equivalente en USD.
                  </p>
                ) : null}
                <Field
                  label="1 USD equivale a"
                  value={quote.usdRate}
                  onValueChange={(value) => updateField('usdRate', value)}
                  suffix={quote.currency}
                  inputRef={rateRef}
                  hint="Se usa al traer productos de otra moneda y para el equivalente en USD del resumen."
                />
              </Disclosure>
            </div>

            <div className="flex flex-col gap-1.5" role="group" aria-label="Descuento global">
              <span className="text-sm font-medium text-muted">Descuento global</span>
              <div className="flex gap-2">
                {(['percent', 'amount'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={quote.discountMode === mode}
                    onClick={() => setQuote((previous) => ({ ...previous, discountMode: mode }))}
                    className={`min-h-12 flex-1 rounded-xl border text-sm font-medium transition-colors ${
                      quote.discountMode === mode
                        ? 'border-brand bg-brand text-brand-ink'
                        : 'border-line bg-surface text-muted'
                    }`}
                  >
                    {mode === 'percent' ? 'Porcentaje' : 'Importe fijo'}
                  </button>
                ))}
              </div>
              <Field
                label={quote.discountMode === 'percent' ? 'Porcentaje de descuento' : 'Importe del descuento'}
                value={quote.globalDiscount}
                onValueChange={(value) => updateField('globalDiscount', value)}
                suffix={quote.discountMode === 'percent' ? '%' : currencySymbol(quote.currency)}
                error={touched.globalDiscount ? errors.globalDiscount : undefined}
              />
            </div>

            <Field
              label="Coste de transporte"
              value={quote.transport}
              onValueChange={(value) => updateField('transport', value)}
              suffix={currencySymbol(quote.currency)}
              error={touched.transport ? errors.transport : undefined}
            />

            <Disclosure
              title="Condiciones comerciales (opcional)"
              open={conditionsOpen}
              onToggle={setConditionsOpen}
            >
              <TextareaField
                label="Condiciones"
                value={quote.conditions}
                onValueChange={(value) => updateField('conditions', value)}
                placeholder="Ej. validez de la oferta, forma de pago o garantía."
              />
              <button
                type="button"
                onClick={() => setQuote(withSuggestedConditions)}
                className="inline-flex min-h-12 items-center text-xs font-semibold text-brand underline"
              >
                Usar condiciones sugeridas
              </button>
            </Disclosure>
          </div>
        </Section>
      </form>

      <QuotePreview
        quote={quote}
        calculation={calculation}
        omittedCount={omittedCount}
        includeUsd={effectiveIncludeUsd}
        onIncludeUsdChange={setIncludeUsd}
        onEditProducts={handleEditProducts}
      />

      <div
        ref={barRef}
        className="sticky bottom-(--nav-h) z-20 border-t border-line bg-surface/95 py-3 backdrop-blur-sm app-gutter"
      >
        {undo && canAddQuoteItem(quote.items) ? (
          <p role="status" className="mb-2 text-xs font-medium text-muted">
            Producto eliminado ·{' '}
            <button
              type="button"
              onClick={undoRemove}
              className="inline-flex min-h-12 items-center font-semibold text-brand underline"
            >
              Deshacer
            </button>
          </p>
        ) : null}
        {downloadError ? (
          <p role="alert" className="mb-2 text-xs font-medium text-danger">
            {downloadError}
          </p>
        ) : null}
        {downloading ? (
          <p role="status" className="mb-2 text-xs font-medium text-muted">
            Generando PDF…
          </p>
        ) : null}
        {downloadOutcome === 'downloaded' && !downloadError ? (
          <p role="status" className="mb-2 text-xs font-medium text-positive-ink">
            PDF descargado.
          </p>
        ) : null}
        {downloadOutcome === 'opened' && !downloadError ? (
          <p role="status" className="mb-2 text-xs font-medium text-positive-ink">
            Abrimos tu PDF en el navegador.
          </p>
        ) : null}
        {justPurchased && !downloading && !downloadOutcome && !downloadError ? (
          <p role="status" className="mb-2 text-xs font-medium text-positive-ink">
            Pago confirmado. Ya puedes descargar tu cotización.
          </p>
        ) : null}
        {action.reason ? (
          <p role="status" className="mb-2 text-xs leading-relaxed text-muted">
            {action.reason}
          </p>
        ) : null}
        {shareWarning ? (
          <p role="status" className="mb-2 text-xs leading-relaxed text-muted">
            {shareWarning}
          </p>
        ) : null}

        <div className="flex items-baseline justify-between gap-3">
          <span className="text-xs font-medium text-muted">Total de la cotización</span>
          <span
            aria-live="polite"
            aria-atomic="true"
            className="tabular text-xl font-bold text-positive-ink"
          >
            {formatMoneyWithCode(calculation.total, quote.currency)}
          </span>
        </div>

        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <Button
            variant="secondary"
            size="lg"
            fullWidth
            disabled={shareDisabled}
            onClick={() => void openWhatsApp(quote, calculation, { includeUsd: effectiveIncludeUsd })}
            icon={<MessageCircle size={18} strokeWidth={2} aria-hidden="true" />}
          >
            Compartir resumen
          </Button>
          <div className="flex flex-1 items-center justify-center gap-1.5">
            <Button
              size="lg"
              fullWidth
              disabled={action.disabled || downloading}
              aria-busy={downloading || undefined}
              onClick={handlePrimary}
              icon={<Download size={18} strokeWidth={2} aria-hidden="true" />}
            >
              {downloading ? 'Generando PDF…' : action.label}
            </Button>
            <InfoPopover label={help.label} text={help.text} avoidRect={avoidBar} />
          </div>
        </div>
      </div>

      {sheetOpen && buyableProducts.length > 0 ? (
        <PurchaseSheet
          open
          products={buyableProducts}
          initialProductId={buyableProducts[0].id}
          onClose={() => setSheetOpen(false)}
          onPurchased={() => {
            setSheetOpen(false)
            setJustPurchased(true)
          }}
        />
      ) : null}
    </div>
  )
}

function Section({
  id,
  title,
  icon,
  children,
}: {
  id?: string
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section
      id={id}
      className="flex flex-col gap-4 border-t border-line pt-4 first:border-t-0 first:pt-0"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-ink">
        <span className="text-brand" aria-hidden="true">
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}
