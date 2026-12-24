import { describe, expect, it } from 'vitest'
import type { Checkpoint } from './types'
import {
  loadCheckpoint,
  memoryCheckpointStorage,
  saveCheckpoint,
  shouldResume,
} from './checkpoint'

const checkpoint: Checkpoint = {
  orderId: 'o-1',
  transactionUuid: 't-1',
  productId: 'quote',
  paid: true,
  idempotencyKey: 'idem-1',
}

describe('checkpoint storage', () => {
  it('guarda y restaura un checkpoint entre desmontajes', () => {
    const storage = memoryCheckpointStorage()

    saveCheckpoint(checkpoint, storage)
    expect(loadCheckpoint(storage)).toEqual(checkpoint)
  })

  it('no restaura un checkpoint caducado', () => {
    const storage = memoryCheckpointStorage()
    saveCheckpoint(checkpoint, storage, 1000)

    expect(loadCheckpoint(storage, 1000 + 16 * 60_000)).toBeNull()
  })

  it('no restaura un checkpoint malformado inyectado a mano', () => {
    const storage = memoryCheckpointStorage()
    storage.save(JSON.stringify({ checkpoint: { paid: true }, savedAt: Date.now() }))

    expect(loadCheckpoint(storage)).toBeNull()
  })

  it('limpia el checkpoint tras el éxito', () => {
    const storage = memoryCheckpointStorage()
    saveCheckpoint(checkpoint, storage)

    saveCheckpoint(null, storage)

    expect(loadCheckpoint(storage)).toBeNull()
  })

  it('no restaura un checkpoint guardado cinco minutos en el futuro', () => {
    const storage = memoryCheckpointStorage()
    const now = 1_000_000
    storage.save(JSON.stringify({ checkpoint, savedAt: now + 5 * 60_000 }))

    expect(loadCheckpoint(storage, now)).toBeNull()
  })

  it('tolera hasta sesenta segundos de desfase futuro', () => {
    const storage = memoryCheckpointStorage()
    const now = 1_000_000
    storage.save(JSON.stringify({ checkpoint, savedAt: now + 60_000 }))
    expect(loadCheckpoint(storage, now)).toEqual(checkpoint)

    storage.save(JSON.stringify({ checkpoint, savedAt: now + 60_001 }))
    expect(loadCheckpoint(storage, now)).toBeNull()
  })

  it('rechaza un checkpoint con status desconocido', () => {
    const storage = memoryCheckpointStorage()
    const now = 1_000_000
    storage.save(
      JSON.stringify({
        checkpoint: { ...checkpoint, status: 'other' },
        savedAt: now,
      }),
    )

    expect(loadCheckpoint(storage, now)).toBeNull()
  })
})

describe('shouldResume', () => {
  it('reanuda con pago ya confirmado aunque la validación haya fallado', () => {
    expect(shouldResume(checkpoint, 'error')).toBe(true)
    expect(shouldResume(checkpoint, 'pending')).toBe(true)
  })

  it('reanuda un pago iniciado para no crear otra factura', () => {
    expect(shouldResume({ ...checkpoint, paid: false }, 'error')).toBe(true)
  })

  it('no reanuda después del éxito ni sin checkpoint', () => {
    expect(shouldResume(checkpoint, 'success')).toBe(false)
    expect(shouldResume(undefined, 'idle')).toBe(false)
  })
})
