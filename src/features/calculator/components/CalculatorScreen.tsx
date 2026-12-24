import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PurchaseSheet } from '../../../components/payments/PurchaseSheet'
import type { CurrencyCode } from '../../../lib/money/currency'
import { formatMoney } from '../../../lib/money/format'
import {
  currentCalculatorEntitlement,
  useCalculatorEntitlement,
} from '../../../lib/permissions/calculator'
import { clearLastExpiredCalculatorGrant } from '../../../lib/permissions/store'
import { calculatorSessionMinutes } from '../../../lib/products/pricing'
import { deliverBytes } from '../../../lib/delivery/deliver'
import { messageForDeliveryError } from '../../../lib/delivery/errors'
import { CALCULATOR_PRODUCT_ID, defaultUsdRateForCurrency } from '../constants'
import { toReusableProduct, syncCalculatorProducts } from '../lib/reuse'
import { focusItemTarget } from '../lib/focus'
import { useTransientStatus } from '../lib/useTransientStatus'
import { useDownloadedReports } from '../lib/useDownloadedReports'
import { usePriceCatalog } from '../lib/usePriceCatalog'
import { calculatorPurchaseAction } from '../lib/purchase'
import {
  invalidItemsLabel,
  priceView,
  sessionTimeLabel,
  sessionWarningMessage,
} from '../lib/statusView'
import { useSessionCountdown } from '../lib/useSessionCountdown'
import type {
  BaseItemCalculation,
  CalculatorItemInput,
  CommerceItemInput,
  ProductionItemCalculation,
  ProductionItemInput,
  ServiceItemCalculation,
  ServiceItemInput,
  CalculatorMode,
  SessionCalculation,
  ValidationErrors,
} from '../types'
import { useCommerceItems } from '../modes/commerce/useCommerceItems'
import { useProductionItems } from '../modes/production/useProductionItems'
import { useServiceItems } from '../modes/services/useServiceItems'
import type { CalculatorReport } from '../../../lib/pdf/calculator'
import { PDF_FILE_NAMES } from '../../../lib/pdf/calculator/types'
import { ActionBar } from './ActionBar'
import { EmptyState } from './EmptyState'
import { ItemTabs } from './ItemTabs'
import { ModeTabs } from './ModeTabs'
import { MODES } from '../modes'
import { SessionTotals } from './SessionTotals'
import { CommerceEditor } from '../modes/commerce/components/CommerceEditor'
import { CommerceResults } from '../modes/commerce/components/CommerceResults'
import { ProductionEditor } from '../modes/production/components/ProductionEditor'
import { ProductionResults } from '../modes/production/components/ProductionResults'
import { ServiceEditor } from '../modes/services/components/ServiceEditor'
import { ServiceResults } from '../modes/services/components/ServiceResults'

interface AnyItems {
  items: CalculatorItemInput[]
  activeItem: CalculatorItemInput | undefined
  activeId: string
  session: SessionCalculation<BaseItemCalculation>
  errors: ValidationErrors
  allErrors: Record<string, ValidationErrors>
  firstInvalidId?: string
  canAdd: boolean
  canRemove: boolean
  atLimit: boolean
  addItem(): void
  duplicateItem(): void
  removeItem(): void
  undoRemove(): void
  selectItem(id: string): void
  updateField(path: string, value: string): void
  touchField(path: string): void
  touchAll(): void
  addLine(list: string): void
  updateLine(list: string, lineId: string, patch: Record<string, string>): void
  removeLine(list: string, lineId: string): void
}

const TABLIST_LABELS: Record<CalculatorMode, string> = {
  commerce: 'Productos de Comercio',
  production: 'Productos de Producción',
  services: 'Servicios',
}

const sessionEndedMessage = (price?: string): string =>
  sessionWarningMessage(0, true, price) ?? 'La sesión terminó. Tus datos siguen aquí.'

const NOUNS: Record<CalculatorMode, { chip: string; plural: string; add: string; empty: string }> = {
  commerce: { chip: 'Producto', plural: 'productos', add: 'Añadir producto', empty: 'Aún no hay productos de Comercio' },
  production: { chip: 'Producto', plural: 'productos', add: 'Añadir producto', empty: 'Aún no hay productos de Producción' },
  services: { chip: 'Servicio', plural: 'servicios', add: 'Añadir servicio', empty: 'Aún no hay servicios' },
}

export function CalculatorScreen() {
  const commerce = useCommerceItems()
  const production = useProductionItems()
  const services = useServiceItems()
  const [mode, setMode] = useState<CalculatorMode>('commerce')
  const entitlement = useCalculatorEntitlement()
  const catalog = usePriceCatalog(CALCULATOR_PRODUCT_ID)
  const countdown = useSessionCountdown(entitlement.expiresAt)
  const reports = useDownloadedReports()
  const [downloading, setDownloading] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const { status, show: showStatus, clear: clearStatus } = useTransientStatus()
  const errorState = useTransientStatus()
  const undoState = useTransientStatus()
  const undo = undoState.status !== undefined
  const closeSheet = useCallback(() => setSheetOpen(false), [])
  const removedId = useRef<string | null>(null)
  const expiredMessage = entitlement.expired && entitlement.status === 'locked'
    ? sessionEndedMessage(catalog.price ?? undefined)
    : undefined
  const warningMessage = sessionWarningMessage(
    countdown.remainingMs,
    countdown.expired,
    catalog.price ?? undefined,
  )
  const alert = downloading ? undefined : expiredMessage ?? warningMessage

  const active: AnyItems = mode === 'commerce'
    ? commerce as AnyItems
    : mode === 'production'
      ? production as AnyItems
      : services as AnyItems
  const noun = NOUNS[mode]
  const activeCalculation = active.session.items.find(item => item.id === active.activeId)

  const commerceReusable = useMemo(
    () => commerce.session.items.map(toReusableProduct),
    [commerce.session.items],
  )
  const productionReusable = useMemo(
    () => production.session.items.map(toReusableProduct),
    [production.session.items],
  )
  const servicesReusable = useMemo(
    () => services.session.items.map(toReusableProduct),
    [services.session.items],
  )

  useEffect(() => {
    syncCalculatorProducts({
      commerce: commerceReusable,
      production: productionReusable,
      services: servicesReusable,
    })
  }, [commerceReusable, productionReusable, servicesReusable])

  useEffect(() => {
    if (commerce.items.length + production.items.length + services.items.length === 0) return
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [commerce.items.length, production.items.length, services.items.length])

  function handleModeChange(next: CalculatorMode) {
    setMode(next)
    clearStatus()
    errorState.clear()
    undoState.clear()
  }

  function handleCurrencyChange(currency: CurrencyCode) {
    active.updateField('currency', currency)
    active.updateField('usdRate', defaultUsdRateForCurrency(currency))
  }

  function handleAdd() {
    active.addItem()
    undoState.clear()
    showStatus(`${noun.chip} añadido.`)
  }

  function handleDuplicate() {
    active.duplicateItem()
    undoState.clear()
  }

  function handleRemove() {
    const wasLast = active.items.length === 1
    const nextId = wasLast ? '' : (active.items.find(item => item.id !== active.activeId)?.id ?? '')
    removedId.current = active.activeId
    active.removeItem()
    undoState.show('undo')
    showStatus(`${noun.chip} eliminado · Deshacer`)
    requestAnimationFrame(() => focusItemTarget(nextId, wasLast))
  }

  function handleUndo() {
    const id = removedId.current ?? active.activeId
    active.undoRemove()
    undoState.clear()
    showStatus(`${noun.chip} restaurado.`)
    requestAnimationFrame(() => focusItemTarget(id, false))
  }

  async function download() {
    if (downloading) return
    setDownloading(true)
    try {
      const { generateCalculatorPdf } = await import('../../../lib/pdf/calculator')
      const report = {
        mode,
        generatedAt: new Date(),
        session: active.session,
      } as unknown as CalculatorReport
      const bytes = await generateCalculatorPdf(report)
      const latest = currentCalculatorEntitlement()
      if (latest.status !== 'granted') {
        errorState.show(
          latest.expired
            ? sessionEndedMessage(catalog.price ?? undefined)
            : 'No pudimos confirmar el acceso. Inténtalo de nuevo.',
        )
        return
      }
      const outcome = await deliverBytes(bytes, PDF_FILE_NAMES[mode], 'application/pdf')
      reports.markDownloaded(mode)
      const label = MODES.find(item => item.value === mode)?.label
      showStatus(
        outcome === 'opened'
          ? `Informe de ${label} listo en tu navegador.`
          : `Informe de ${label} descargado.`,
      )
    } catch (error) {
      errorState.show(messageForDeliveryError(error))
    } finally {
      setDownloading(false)
    }
  }

  function handlePrimary() {
    if (active.session.invalidCount > 0) {
      active.touchAll()
      if (active.firstInvalidId) active.selectItem(active.firstInvalidId)
      errorState.show(`${invalidItemsLabel(active.session.invalidCount, 'Revisa')}.`)
      requestAnimationFrame(() => {
        const invalid = document.querySelector<HTMLElement>('[aria-invalid="true"]')
        const details = invalid?.closest('details') as HTMLDetailsElement | null
        if (details) details.open = true
        invalid?.scrollIntoView({ block: 'center', inline: 'nearest' })
        invalid?.focus()
      })
      return
    }
    const action = calculatorPurchaseAction({
      status: entitlement.status,
      hasItems: active.items.length > 0,
      price: catalog.price,
      expired: entitlement.expired,
    })
    const view = priceView(catalog.status, catalog.price, entitlement.status !== 'granted')
    if (view.retry) {
      catalog.retry()
      return
    }
    if (action.opensSheet) {
      setSheetOpen(true)
      return
    }
    if (!action.disabled && entitlement.status === 'granted') void download()
  }

  const purchase = calculatorPurchaseAction({
    status: entitlement.status,
    hasItems: active.items.length > 0,
    price: catalog.price,
    expired: entitlement.expired,
  })
  const priceStatus = priceView(catalog.status, catalog.price, entitlement.status !== 'granted')
  let buttonLabel = purchase.label
  let buttonDisabled = purchase.disabled
  if (entitlement.status === 'checking') {
    buttonLabel = 'Comprobando acceso…'
    buttonDisabled = true
  } else if (active.session.invalidCount > 0) {
    buttonLabel = invalidItemsLabel(active.session.invalidCount, 'Revisar')
    buttonDisabled = false
  } else if (entitlement.status !== 'granted' && priceStatus.disabled) {
    buttonLabel = priceStatus.label
    buttonDisabled = true
  }
  if (downloading) {
    buttonLabel = 'Generando PDF…'
    buttonDisabled = true
  }

  const priceLabel = activeCalculation
    ? `Este ${noun.chip.toLowerCase()}: ${formatMoney(activeCalculation.salePrice, activeCalculation.currency)}`
    : 'Completa los datos'

  return (
    <div className="calculator-shell app-gutter view-enter mx-auto flex w-full max-w-5xl flex-col pb-[calc(var(--nav-h)+var(--action-h)+1rem)]">
      <header className="pt-5">
        <h1 className="text-xl font-bold text-ink">Calculadora de precios</h1>
        <p className="text-xs text-muted">Comercio, Producción y Servicios · resultados gratis</p>
      </header>

      <div className="mt-4">
        <ModeTabs value={mode} downloaded={reports.downloaded} onChange={handleModeChange} />
      </div>

      <div
        role="tabpanel"
        id={`mode-panel-${mode}`}
        aria-labelledby={`mode-tab-${mode}`}
        className="mt-4 flex flex-col gap-4"
      >
        {active.items.length === 0 ? (
          <EmptyState
            title={noun.empty}
            label={noun.add}
            onAdd={handleAdd}
          />
        ) : (
          <>
            <ItemTabs
              items={active.items.map(item => ({ id: item.id, name: item.name }))}
              activeId={active.activeId}
              errorIds={Object.keys(active.allErrors)}
              noun={noun.chip}
              tablistLabel={TABLIST_LABELS[mode]}
              addLabel={noun.add}
              onSelect={active.selectItem}
              onAdd={handleAdd}
            />
            <div
              id="item-panel"
              role="tabpanel"
              aria-labelledby={`item-tab-${active.activeId}`}
              className="grid gap-4 lg:grid-cols-2 lg:items-start"
            >
              {mode === 'commerce' && active.activeItem ? (
                <>
                  <CommerceEditor
                    item={active.activeItem as CommerceItemInput}
                    errors={active.errors}
                    canRemove={active.canRemove}
                    onChange={active.updateField}
                    onTouch={active.touchField}
                    onCurrencyChange={handleCurrencyChange}
                    onRemove={handleRemove}
                    onDuplicate={handleDuplicate}
                  />
                  <div>
                    <CommerceResults
                      calculation={activeCalculation}
                      rounding={(active.activeItem?.rounding ?? 'none') as 'none' | 'down' | 'up'}
                      onRoundingChange={value => active.updateField('rounding', value)}
                    />
                  </div>
                </>
              ) : mode === 'production' && active.activeItem ? (
                <>
                  <ProductionEditor
                    item={active.activeItem as ProductionItemInput}
                    errors={active.errors}
                    canRemove={active.canRemove}
                    capacityWarning={(activeCalculation as ProductionItemCalculation | undefined)?.capacityWarning ?? false}
                    onChange={active.updateField}
                    onTouch={active.touchField}
                    onCurrencyChange={handleCurrencyChange}
                    onRemove={handleRemove}
                    onDuplicate={handleDuplicate}
                    onAddLine={active.addLine}
                    onUpdateLine={active.updateLine}
                    onRemoveLine={active.removeLine}
                  />
                  <div>
                    <ProductionResults
                      calculation={activeCalculation}
                      rounding={(active.activeItem?.rounding ?? 'none') as 'none' | 'down' | 'up'}
                      onRoundingChange={value => active.updateField('rounding', value)}
                    />
                  </div>
                </>
              ) : mode === 'services' && active.activeItem ? (
                <>
                  <ServiceEditor
                    item={active.activeItem as ServiceItemInput}
                    errors={active.errors}
                    canRemove={active.canRemove}
                    capacityWarning={(activeCalculation as ServiceItemCalculation | undefined)?.capacityWarning ?? false}
                    onChange={active.updateField}
                    onTouch={active.touchField}
                    onCurrencyChange={handleCurrencyChange}
                    onRemove={handleRemove}
                    onDuplicate={handleDuplicate}
                    onAddLine={active.addLine}
                    onUpdateLine={active.updateLine}
                    onRemoveLine={active.removeLine}
                  />
                  <div>
                    <ServiceResults
                      calculation={activeCalculation}
                      rounding={(active.activeItem?.rounding ?? 'none') as 'none' | 'down' | 'up'}
                      onRoundingChange={value => active.updateField('rounding', value)}
                    />
                  </div>
                </>
              ) : (
                <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
                  Completa los datos para ver el precio de este {noun.chip.toLowerCase()}.
                </p>
              )}
              <div className="lg:col-span-2">
                <SessionTotals session={active.session} noun={noun.plural as 'productos' | 'servicios'} />
              </div>
            </div>
          </>
        )}
      </div>
      {(['commerce', 'production', 'services'] as CalculatorMode[])
        .filter(value => value !== mode)
        .map(value => (
          <div
            key={value}
            id={`mode-panel-${value}`}
            role="tabpanel"
            aria-labelledby={`mode-tab-${value}`}
            hidden
          />
        ))}

      <ActionBar
        context={`${MODES.find(item => item.value === mode)?.label} · ${noun.chip} · ${active.items.length} de 20`}
        price={priceLabel}
        time={entitlement.status === 'granted'
          ? sessionTimeLabel(countdown.remainingMs, countdown.expired)
          : `${calculatorSessionMinutes(catalog.product)} min por sesión`}
        buttonLabel={buttonLabel}
        buttonDisabled={buttonDisabled}
        busy={downloading}
        onButton={handlePrimary}
        status={status}
        error={errorState.status}
        alert={alert}
        expired={Boolean(expiredMessage) || countdown.expired}
        undoLabel={undo ? `${noun.chip} eliminado` : undefined}
        onUndo={undo ? handleUndo : undefined}
        sessionPrice={catalog.price}
        sessionMinutes={calculatorSessionMinutes(catalog.product)}
      />

      <PurchaseSheet
        open={sheetOpen}
        products={catalog.product ? [catalog.product] : []}
        initialProductId={CALCULATOR_PRODUCT_ID}
        onClose={closeSheet}
        onPurchased={() => {
          setSheetOpen(false)
          reports.reset()
          clearLastExpiredCalculatorGrant()
          showStatus('Pago confirmado. Descarga el informe de cada modalidad.')
        }}
      />
    </div>
  )
}
