import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import type { VerifiedPermission } from '../api/types'
import {
  configurePermissionStorage,
  consumeQuoteGrant,
  getPermissionsSnapshot,
  initializePermissions,
  isPermissionsReady,
  removePermission,
  resetPermissionStore,
  storeValidatedPermission,
  subscribePermissions,
} from './store'
import { memoryPermissionStorage, type PermissionStorage } from './storage'
import type { StoredPermission } from './types'

const expiresAt = '2099-12-01T00:00:00.000Z'
const verifiedFor = (orderId: string): VerifiedPermission => ({
  orderId,
  productId: 'quote',
  permissionExpiresAt: expiresAt,
  grants: [{ type: 'quotes', expiresAt, quantity: 2 }],
})
const storedFor = (orderId: string, token: string, quoteUsed = 0): StoredPermission => ({
  orderId,
  productId: 'quote',
  token,
  permissionExpiresAt: expiresAt,
  grants: [{ type: 'quotes', expiresAt, quantity: 2 }],
  quoteUsed,
})

describe('permission store', () => {
  let storage: PermissionStorage

  beforeEach(() => {
    storage = memoryPermissionStorage()
    configurePermissionStorage(storage)
    resetPermissionStore()
  })

  it('descarta un token guardado que el backend rechaza', async () => {
    storage = memoryPermissionStorage([storedFor('o-bad', 'inyectado')])
    configurePermissionStorage(storage)
    const validate = vi.fn(async (token: string) => {
      if (token !== 'bueno') throw new ApiError('PERMISSION_INVALID', 401, 'No válido.')
      return verifiedFor('o-bad')
    })

    await initializePermissions(validate)

    expect(getPermissionsSnapshot().records).toHaveLength(0)
    expect(storage.read()).toHaveLength(0)
    expect(isPermissionsReady()).toBe(true)
  })

  it('conserva solo los tokens que el backend valida', async () => {
    storage = memoryPermissionStorage([
      storedFor('o-bad', 'inyectado'),
      storedFor('o-good', 'bueno'),
    ])
    configurePermissionStorage(storage)
    const validate = vi.fn(async (token: string) => {
      if (token === 'inyectado') throw new ApiError('PERMISSION_INVALID', 401, 'No válido.')
      return verifiedFor(token === 'bueno' ? 'o-good' : 'o-bad')
    })

    await initializePermissions(validate)

    expect(getPermissionsSnapshot().records).toHaveLength(1)
    expect(getPermissionsSnapshot().records[0].token).toBe('bueno')
  })

  it('guarda solo un permiso ya verificado por el backend', () => {
    storeValidatedPermission({ token: 'jwt', verified: verifiedFor('o-1') })

    expect(storage.read()).toMatchObject([
      { orderId: 'o-1', token: 'jwt', quoteUsed: 0, grants: [{ type: 'quotes', quantity: 2 }] },
    ])
  })

  it('actualiza el contador local solo con lo que dice el backend', async () => {
    storeValidatedPermission({ token: 'jwt-a', verified: verifiedFor('o-a') })
    storeValidatedPermission({ token: 'jwt-b', verified: verifiedFor('o-b') })
    const consume = vi.fn(async (token: string) => ({
      consumed: true as const,
      remaining: token === 'jwt-a' ? 1 : 2,
    }))

    expect(await consumeQuoteGrant('o-a', consume)).toEqual({
      consumed: true,
      remaining: 1,
    })
    expect(consume).toHaveBeenCalledWith('jwt-a')

    const records = getPermissionsSnapshot().records
    expect(records.find((r) => r.orderId === 'o-a')?.quoteUsed).toBe(1)
    expect(records.find((r) => r.orderId === 'o-b')?.quoteUsed).toBe(0)
    expect(storage.read().find((r) => r.orderId === 'o-a')?.quoteUsed).toBe(1)
  })

  it('un contador local manipulado no puede superar el del servidor', async () => {
    storeValidatedPermission({
      token: 'jwt',
      verified: {
        ...verifiedFor('o-1'),
        grants: [{ type: 'quotes', expiresAt, quantity: 1 }],
      },
    })
    storage.write([
      { ...storage.read()[0], quoteUsed: 0 },
    ])
    configurePermissionStorage(storage)
    await initializePermissions(async () => verifiedFor('o-1'))

    const consume = vi.fn(async () => {
      throw new ApiError('GRANT_EXHAUSTED', 409, 'Agotado.')
    })
    await expect(consumeQuoteGrant('o-1', consume)).rejects.toMatchObject({
      code: 'GRANT_EXHAUSTED',
    })
    expect(getPermissionsSnapshot().records[0].quoteUsed).toBe(0)
  })

  it('la última descarga consumed=true con remaining=0 se entrega igual', async () => {
    storeValidatedPermission({
      token: 'jwt',
      verified: {
        ...verifiedFor('o-1'),
        grants: [{ type: 'quotes', expiresAt, quantity: 1 }],
      },
    })

    const result = await consumeQuoteGrant('o-1', async () => ({
      consumed: true,
      remaining: 0,
    }))

    expect(result.consumed).toBe(true)
    expect(getPermissionsSnapshot().records[0].quoteUsed).toBe(1)
  })

  it('elimina solo el permiso indicado y notifica', () => {
    storeValidatedPermission({ token: 'jwt-1', verified: verifiedFor('o-1') })
    storeValidatedPermission({ token: 'jwt-2', verified: verifiedFor('o-2') })
    const listener = vi.fn()
    const unsubscribe = subscribePermissions(listener)

    removePermission('o-1')

    expect(getPermissionsSnapshot().records.map((item) => item.orderId)).toEqual(['o-2'])
    expect(storage.read().map((item) => item.orderId)).toEqual(['o-2'])
    expect(listener).toHaveBeenCalledTimes(1)

    removePermission('missing')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })
})
