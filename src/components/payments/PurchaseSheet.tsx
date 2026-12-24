import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AlertCircle, Check, Info, X } from 'lucide-react'
import { createPayment, validatePermission, verifyPayment } from '../../lib/api/payments'
import type { Product, ProductId } from '../../lib/api/types'
import { createId } from '../../lib/id'
import { parseDecimal } from '../../lib/money/decimal'
import { formatMoneyWithCode } from '../../lib/money/format'
import { loadCheckpoint, saveCheckpoint, shouldResume } from '../../lib/payments/checkpoint'
import {
  clearPendingIdempotency,
  loadPendingIdempotency,
  savePendingIdempotency,
} from '../../lib/payments/idempotency'
import { errorCodeOf, messageForSdkError } from '../../lib/payments/errors'
import { runPurchase } from '../../lib/payments/purchase'
import type { Checkpoint, PurchasePhase } from '../../lib/payments/types'
import { storeValidatedPermission } from '../../lib/permissions/store'
import { celebratePurchase, shouldCelebrate, showNativeToast } from '../../lib/qvapay/feedback'
import { getQvaPay } from '../../lib/qvapay/sdk'
import { Button } from '../ui/Button'
import { purchaseView, sdkAvailabilityMessage, type PurchaseTone } from './copy'

const TONE_CLASS: Record<PurchaseTone, string> = {
  progress: 'text-muted',
  notice: 'text-brand',
  error: 'text-danger',
  success: 'text-positive-ink',
}

interface PurchaseSheetProps {
  open: boolean
  products: Product[]
  initialProductId?: ProductId
  onClose: () => void
  onPurchased: (productId: ProductId) => void
}

export function PurchaseSheet({
  open,
  products,
  initialProductId,
  onClose,
  onPurchased,
}: PurchaseSheetProps) {
  const [selectedId, setSelectedId] = useState<ProductId | null>(
    initialProductId ?? products[0]?.id ?? null,
  )
  const [phase, setPhase] = useState<PurchasePhase>('idle')
  const [message, setMessage] = useState<string | undefined>()
  const [checkpoint, setCheckpoint] = useState<Checkpoint | undefined>(() => {
    const saved = loadCheckpoint()
    return saved?.productId === (initialProductId ?? products[0]?.id) ? saved : undefined
  })
  const [busy, setBusy] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  const dialogRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const runIdRef = useRef(0)
  const mountedRef = useRef(true)
  const resetFeedback = useCallback(() => {
    setPhase('idle')
    setMessage(undefined)
  }, [])

  // CalculatorScreen mantiene la hoja montada. Al reabrir se descarta el estado
  // de un intento terminado, pero se conserva el intento en curso y el
  // checkpoint para reanudar.
  if (wasOpen !== open) {
    setWasOpen(open)
    if (open && !busy) resetFeedback()
  }

  const handleClose = useCallback(() => {
    if (busy) abortRef.current?.abort()
    else resetFeedback()
    onClose()
  }, [busy, onClose, resetFeedback])

  useEffect(() => {
    return () => {
      mountedRef.current = false
      abortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    if (!open) return
    const previous = document.activeElement as HTMLElement | null
    const focusables = () => Array.from(
      dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      ) ?? [],
    )
    focusables()[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        handleClose()
        return
      }
      if (event.key !== 'Tab') return
      const items = focusables()
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      previous?.focus()
    }
  }, [open, handleClose])

  useEffect(() => {
    if (!open) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [open])

  if (!open) return null

  const product = products.find((item) => item.id === selectedId)
  const hasSdk = getQvaPay() !== undefined
  const view = purchaseView(phase, message)
  const price = product ? formatMoneyWithCode(parseDecimal(product.price), 'USD') : ''
  const canResume = shouldResume(checkpoint, phase)
  const actionLabel = canResume
    ? checkpoint?.paid
      ? 'Comprobar de nuevo'
      : 'Reintentar pago'
    : phase === 'success'
      ? 'Listo'
      : product
        ? `Pagar ${price}`
        : 'Pagar'

  async function start(resume?: Checkpoint) {
    if (!product || busy) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const runId = runIdRef.current + 1
    runIdRef.current = runId
    setMessage(undefined)
    setBusy(true)
    const outcome = await runPurchase(
      {
        create: (productId, key, signal) => createPayment(productId, key, signal),
        pay: (transactionUuid) => {
          const sdk = getQvaPay()
          if (!sdk) throw { code: 'NOT_ALLOWED', message: sdkAvailabilityMessage(false) }
          return sdk.payments.payInvoice(transactionUuid).catch((error: unknown) => {
            if (errorCodeOf(error) === 'BUSY') {
              void showNativeToast(sdk, messageForSdkError(error), 'error')
            }
            throw error
          })
        },
        verify: (orderId, transactionUuid, signal) =>
          verifyPayment(orderId, transactionUuid, signal),
        validate: validatePermission,
        save: storeValidatedPermission,
        onPhase: (next, detail) => {
          if (!mountedRef.current || runIdRef.current !== runId) return
          setPhase(next)
          if (detail) setMessage(detail)
        },
        onCheckpoint: (next) => {
          if (!mountedRef.current || runIdRef.current !== runId) return
          setCheckpoint(next)
          saveCheckpoint(next)
        },
        loadIdempotencyKey: loadPendingIdempotency,
        saveIdempotencyKey: savePendingIdempotency,
        clearIdempotencyKey: clearPendingIdempotency,
        newIdempotencyKey: createId,
        sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
        signal: controller.signal,
      },
      product.id,
      resume,
    )
    if (!mountedRef.current || runIdRef.current !== runId) return
    if (abortRef.current === controller) abortRef.current = null
    if (outcome.kind === 'success') {
      saveCheckpoint(null)
      setCheckpoint(undefined)
      resetFeedback()
      setBusy(false)
      if (shouldCelebrate(outcome.kind)) void celebratePurchase()
      onPurchased(product.id)
    } else {
      setCheckpoint(outcome.checkpoint ?? undefined)
      saveCheckpoint(outcome.checkpoint ?? null)
      setBusy(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-2 sm:items-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="purchase-title"
        className="app-gutter flex max-h-[calc(100dvh-1rem)] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-line bg-surface pt-5 shadow-2xl sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 px-1">
          <div>
            <h2 id="purchase-title" className="text-lg font-bold text-ink">
              Pagar con QvaPay
            </h2>
            <p className="text-xs text-muted">El servidor confirma el pago antes de desbloquear.</p>
            {selectedId === 'calculator' ? (
              <p className="mt-1 text-xs font-semibold text-brand">
                1 pago · informes descargables durante los 30 min · resultados gratis
              </p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar"
            className="flex size-12 items-center justify-center rounded-xl text-muted hover:bg-brand-soft"
          >
            <X size={20} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto pb-3">
          {products.length > 1 ? (
            <div className="mt-4 flex flex-col gap-2" role="group" aria-label="Producto">
              {products.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  disabled={busy}
                  aria-pressed={item.id === selectedId}
                  onClick={() => {
                    setSelectedId(item.id)
                    resetFeedback()
                    setCheckpoint(undefined)
                    saveCheckpoint(null)
                  }}
                  className={`flex min-h-12 items-center justify-between gap-3 rounded-xl border px-3.5 text-left text-sm ${
                    item.id === selectedId
                      ? 'border-brand bg-brand-soft text-ink'
                      : 'border-line bg-surface text-muted'
                  } disabled:opacity-50`}
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="tabular">{formatMoneyWithCode(parseDecimal(item.price), 'USD')}</span>
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-5 flex items-center justify-between rounded-xl bg-brand-soft px-4 py-3">
            <span className="text-sm font-medium text-ink">Total a pagar</span>
            <span className="tabular text-lg font-bold text-brand">{price}</span>
          </div>

          <p
            key={view.tone}
            role={view.tone === 'error' ? 'alert' : 'status'}
            className={`mt-3 flex min-h-5 items-center gap-1.5 text-sm ${TONE_CLASS[view.tone]}`}
          >
            {view.tone === 'error' ? <AlertCircle size={16} aria-hidden="true" /> : null}
            {view.tone === 'notice' ? <Info size={16} aria-hidden="true" /> : null}
            {view.tone === 'success' ? <Check size={16} aria-hidden="true" /> : null}
            {view.text}
          </p>
          {canResume ? (
            <p className="mt-1 text-xs text-muted">
              Si cierras esta hoja, podrás comprobar el pago al volver.
            </p>
          ) : null}
          {!hasSdk ? (
            <p className="mt-1 text-xs text-danger">{sdkAvailabilityMessage(false)}</p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-line bg-surface pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="flex gap-2">
            <Button variant="secondary" onClick={handleClose} className="flex-1">
              Cancelar
            </Button>
            <Button
              onClick={() => void start(canResume ? checkpoint : undefined)}
              disabled={!product || !hasSdk || busy || phase === 'success'}
              className="flex-2"
            >
              {actionLabel}
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}
