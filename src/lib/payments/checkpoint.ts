import { PRODUCT_IDS, type ProductId } from '../api/types'
import type { Checkpoint, PurchasePhase } from './types'

const KEY = 'qvatools.checkout.v1'
const MAX_AGE_MS = 15 * 60_000
const MAX_FUTURE_SKEW_MS = 60_000

export interface CheckpointStorage {
  read(): string | null
  save(raw: string | null): void
}

export function sessionCheckpointStorage(): CheckpointStorage {
  return {
    read() {
      try {
        return window.sessionStorage.getItem(KEY)
      } catch {
        return null
      }
    },
    save(raw) {
      try {
        if (raw === null) window.sessionStorage.removeItem(KEY)
        else window.sessionStorage.setItem(KEY, raw)
      } catch {
        // Sin sessionStorage el checkpoint vive solo en memoria.
      }
    },
  }
}

export function memoryCheckpointStorage(initial: string | null = null): CheckpointStorage {
  let raw = initial
  return {
    read: () => raw,
    save: (next) => {
      raw = next
    },
  }
}

function isCheckpoint(value: unknown, now: number, savedAt: number): value is Checkpoint {
  if (!Number.isFinite(savedAt)) return false
  if (now - savedAt > MAX_AGE_MS) return false
  if (savedAt - now > MAX_FUTURE_SKEW_MS) return false
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<Checkpoint>
  return (
    typeof candidate.orderId === 'string' &&
    typeof candidate.transactionUuid === 'string' &&
    typeof candidate.idempotencyKey === 'string' &&
    typeof candidate.paid === 'boolean' &&
    (candidate.status === undefined ||
      candidate.status === 'paid' ||
      candidate.status === 'pending') &&
    PRODUCT_IDS.includes(candidate.productId as ProductId)
  )
}

export function saveCheckpoint(
  checkpoint: Checkpoint | null,
  storage: CheckpointStorage = sessionCheckpointStorage(),
  now = Date.now(),
): void {
  storage.save(checkpoint ? JSON.stringify({ checkpoint, savedAt: now }) : null)
}

export function loadCheckpoint(
  storage: CheckpointStorage = sessionCheckpointStorage(),
  now = Date.now(),
): Checkpoint | null {
  const raw = storage.read()
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as { checkpoint?: unknown; savedAt?: unknown }
    if (typeof parsed.savedAt !== 'number') return null
    return isCheckpoint(parsed.checkpoint, now, parsed.savedAt) ? parsed.checkpoint : null
  } catch {
    return null
  }
}

/** La reanudación depende del checkpoint, no de la fase en que falló la UI. */
export function shouldResume(
  checkpoint: Checkpoint | undefined,
  phase: PurchasePhase,
): boolean {
  return checkpoint !== undefined && phase !== 'success'
}
