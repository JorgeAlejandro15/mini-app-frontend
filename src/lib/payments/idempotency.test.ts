import { describe, expect, it } from 'vitest'
import {
  clearPendingIdempotency,
  loadPendingIdempotency,
  memoryIdempotencyStorage,
  savePendingIdempotency,
} from './idempotency'

describe('idempotencia pendiente de checkout', () => {
  it('reutiliza la clave pendiente del mismo producto y la limpia al terminar', () => {
    const storage = memoryIdempotencyStorage()
    const now = 1_000_000
    savePendingIdempotency('quote', 'k-1', storage, now)

    expect(loadPendingIdempotency('quote', storage, now)).toBe('k-1')
    expect(loadPendingIdempotency('catalog-30d', storage, now)).toBeNull()

    clearPendingIdempotency(storage)
    expect(loadPendingIdempotency('quote', storage, now)).toBeNull()
  })

  it('descarta una clave pendiente caducada', () => {
    const storage = memoryIdempotencyStorage()
    const now = 1_000
    savePendingIdempotency('quote', 'k-1', storage, now)

    expect(
      loadPendingIdempotency('quote', storage, now + 15 * 60_000 + 1),
    ).toBeNull()
  })
})
