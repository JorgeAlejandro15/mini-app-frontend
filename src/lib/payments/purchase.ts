import type { ProductId } from '../api/types'
import {
  errorCodeOf,
  isUserCancelled,
  messageForApiError,
  messageForSdkError,
} from './errors'
import type { Checkpoint, PurchaseDeps, PurchaseOutcome } from './types'

export type { Checkpoint, PurchaseDeps, PurchaseOutcome } from './types'

export async function runPurchase(
  deps: PurchaseDeps,
  productId: ProductId,
  checkpoint?: Checkpoint,
): Promise<PurchaseOutcome> {
  const maxAttempts = deps.maxVerifyAttempts ?? 8
  let current = checkpoint

  if (!current) {
    deps.onPhase('creating')
    const idempotencyKey = deps.newIdempotencyKey()
    let created
    try {
      created = await deps.create(productId, idempotencyKey)
    } catch (error) {
      const message = messageForApiError(error)
      deps.onPhase('error', message)
      return { kind: 'error', message }
    }
    current = {
      orderId: created.orderId,
      transactionUuid: created.transactionUuid,
      productId,
      paid: false,
      idempotencyKey,
      status: created.status,
    }
  }

  if (!current.paid && current.status !== 'paid') {
    deps.onPhase('paying')
    try {
      await deps.pay(current.transactionUuid)
    } catch (error) {
      if (isUserCancelled(error)) {
        deps.onPhase('cancelled')
        return { kind: 'cancelled', checkpoint: current }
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
    deps.onPhase('verifying')
    let verified
    try {
      verified = await deps.verify(current.orderId, current.transactionUuid)
    } catch (error) {
      const code = errorCodeOf(error)
      if (code === 'PAYMENT_PENDING') {
        const retry =
          typeof error === 'object' && error !== null && 'retryAfterSeconds' in error
            ? (error as { retryAfterSeconds?: number }).retryAfterSeconds ?? 5
            : 5
        if (attempt < maxAttempts - 1) {
          await deps.sleep(Math.max(0, retry) * 1000)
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

  deps.onPhase('pending', pendingMessage)
  return { kind: 'pending', message: pendingMessage, checkpoint: current }
}
