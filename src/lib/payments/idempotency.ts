import { PRODUCT_IDS, type ProductId } from '../api/types'

const KEY = 'qvatools.checkout.idempotency.v1'
const MAX_AGE_MS = 15 * 60_000
const MAX_FUTURE_SKEW_MS = 60_000

export interface IdempotencyStorage {
  read(): string | null
  save(raw: string | null): void
}

export function sessionIdempotencyStorage(): IdempotencyStorage {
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
        // Sin sessionStorage la clave vive solo en memoria.
      }
    },
  }
}

export function memoryIdempotencyStorage(
  initial: string | null = null,
): IdempotencyStorage {
  let raw = initial
  return {
    read: () => raw,
    save: (next) => {
      raw = next
    },
  }
}

function parsePending(
  raw: string | null,
  now: number,
): { productId: ProductId; key: string } | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as {
      productId?: unknown
      key?: unknown
      savedAt?: unknown
    }
    if (typeof parsed.savedAt !== 'number' || !Number.isFinite(parsed.savedAt)) {
      return null
    }
    if (now - parsed.savedAt > MAX_AGE_MS || parsed.savedAt - now > MAX_FUTURE_SKEW_MS) {
      return null
    }
    if (
      typeof parsed.productId !== 'string' ||
      !(PRODUCT_IDS as readonly string[]).includes(parsed.productId)
    ) {
      return null
    }
    if (typeof parsed.key !== 'string' || parsed.key.length === 0) return null
    return { productId: parsed.productId as ProductId, key: parsed.key }
  } catch {
    return null
  }
}

export function loadPendingIdempotency(
  productId: ProductId,
  storage: IdempotencyStorage = sessionIdempotencyStorage(),
  now = Date.now(),
): string | null {
  const pending = parsePending(storage.read(), now)
  return pending?.productId === productId ? pending.key : null
}

export function savePendingIdempotency(
  productId: ProductId,
  key: string,
  storage: IdempotencyStorage = sessionIdempotencyStorage(),
  now = Date.now(),
): void {
  storage.save(JSON.stringify({ productId, key, savedAt: now }))
}

export function clearPendingIdempotency(
  storage: IdempotencyStorage = sessionIdempotencyStorage(),
): void {
  storage.save(null)
}
