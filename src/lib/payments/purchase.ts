import type { ProductId } from '../api/types'
import type { VerifyPaymentResponse } from '../api/types'
import {
  errorCodeOf,
  isTerminalPaymentError,
  isUserCancelled,
  messageForApiError,
  messageForSdkError,
} from './errors'
import type { Checkpoint, PurchaseDeps, PurchaseOutcome } from './types'

export type { Checkpoint, PurchaseDeps, PurchaseOutcome } from './types'

function cancelled(current?: Checkpoint): PurchaseOutcome {
  return current ? { kind: 'cancelled', checkpoint: current } : { kind: 'cancelled' }
}

async function grant(
  deps: PurchaseDeps,
  verified: VerifyPaymentResponse,
  current: Checkpoint,
): Promise<PurchaseOutcome> {
  if (deps.signal?.aborted) {
    deps.onPhase('cancelled')
    return cancelled(current)
  }
  try {
    const validated = await deps.validate(verified.permission)
    deps.save({ token: verified.permission, verified: validated })
    deps.onPhase('success')
    return {
      kind: 'success',
      checkpoint: current,
      verified: { token: verified.permission, verified: validated },
    }
  } catch {
    const message = 'No pudimos validar el permiso con el servidor. Vuelve a intentarlo.'
    deps.onPhase('error', message)
    return { kind: 'error', message, checkpoint: current }
  }
}

export async function runPurchase(
  deps: PurchaseDeps,
  productId: ProductId,
  checkpoint?: Checkpoint,
): Promise<PurchaseOutcome> {
  const maxAttempts = deps.maxVerifyAttempts ?? 8
  const signal = deps.signal
  const aborted = () => signal?.aborted === true
  const callCreate = (key: string) =>
    signal ? deps.create(productId, key, signal) : deps.create(productId, key)
  const callVerify = (orderId: string, transactionUuid: string) =>
    signal
      ? deps.verify(orderId, transactionUuid, signal)
      : deps.verify(orderId, transactionUuid)

  let current = checkpoint

  if (!current) {
    if (aborted()) {
      deps.onPhase('cancelled')
      return cancelled()
    }
    deps.onPhase('creating')
    const idempotencyKey =
      deps.loadIdempotencyKey(productId) ?? deps.newIdempotencyKey()
    deps.saveIdempotencyKey(productId, idempotencyKey)
    let created
    try {
      created = await callCreate(idempotencyKey)
    } catch (error) {
      if (aborted() || errorCodeOf(error) === 'ABORTED') {
        deps.onPhase('cancelled')
        return cancelled()
      }
      const message = messageForApiError(error)
      deps.onPhase('error', message)
      return { kind: 'error', message }
    }
    deps.clearIdempotencyKey()
    current = {
      orderId: created.orderId,
      transactionUuid: created.transactionUuid,
      productId,
      paid: created.status === 'paid',
      idempotencyKey,
      status: created.status,
    }
    deps.onCheckpoint(current)
  }

  if (aborted()) return cancelled(current)

  if (!current.paid && current.status !== 'paid') {
    deps.onPhase('paying')
    try {
      await deps.pay(current.transactionUuid)
    } catch (error) {
      if (isUserCancelled(error)) {
        deps.onPhase('cancelled')
        return cancelled(current)
      }
      if (errorCodeOf(error) === 'NOT_ALLOWED') {
        try {
          const verified = await callVerify(current.orderId, current.transactionUuid)
          return await grant(deps, verified, current)
        } catch (verifyError) {
          if (aborted() || errorCodeOf(verifyError) === 'ABORTED') {
            deps.onPhase('cancelled')
            return cancelled(current)
          }
          if (isTerminalPaymentError(verifyError)) {
            const message = messageForApiError(verifyError)
            deps.onPhase('error', message)
            return { kind: 'error', message, checkpoint: undefined }
          }
        }
        const message = messageForSdkError(error)
        deps.onPhase('error', message)
        return { kind: 'error', message, checkpoint: current }
      }
      const message = messageForSdkError(error)
      deps.onPhase('error', message)
      return { kind: 'error', message, checkpoint: current }
    }
    current = { ...current, paid: true }
    deps.onCheckpoint(current)
  }

  let pendingMessage = 'El pago aún se está confirmando.'
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    if (aborted()) return cancelled(current)
    deps.onPhase('verifying')
    let verified
    try {
      verified = await callVerify(current.orderId, current.transactionUuid)
    } catch (error) {
      if (aborted() || errorCodeOf(error) === 'ABORTED') {
        deps.onPhase('cancelled')
        return cancelled(current)
      }
      if (isTerminalPaymentError(error)) {
        const message = messageForApiError(error)
        deps.onPhase('error', message)
        return { kind: 'error', message, checkpoint: undefined }
      }
      if (errorCodeOf(error) === 'PAYMENT_PENDING') {
        const retry =
          typeof error === 'object' && error !== null && 'retryAfterSeconds' in error
            ? (error as { retryAfterSeconds?: number }).retryAfterSeconds ?? 5
            : 5
        if (attempt < maxAttempts - 1) {
          await deps.sleep(Math.max(0, retry) * 1000)
          if (aborted()) {
            deps.onPhase('cancelled')
            return cancelled(current)
          }
          continue
        }
        pendingMessage = messageForApiError(error)
        deps.onPhase('pending', pendingMessage)
        return { kind: 'pending', message: pendingMessage, checkpoint: current }
      }
      const message = messageForApiError(error)
      deps.onPhase('error', message)
      return { kind: 'error', message, checkpoint: current }
    }
    return grant(deps, verified, current)
  }

  deps.onPhase('pending', pendingMessage)
  return { kind: 'pending', message: pendingMessage, checkpoint: current }
}
