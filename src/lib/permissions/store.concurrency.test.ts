import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import type { Grant, VerifiedPermission } from '../api/types'
import { getCalculatorEntitlement } from './calculator'
import {
  configurePermissionStorage,
  consumeQuoteGrant,
  getLastExpiredCalculatorGrant,
  getPermissionsSnapshot,
  initializePermissions,
  isPermissionsReady,
  removePermission,
  resetPermissionStore,
  storeValidatedPermission,
  type QuoteConsumeResult,
} from './store'
import { memoryPermissionStorage } from './storage'
import type { StoredPermission } from './types'

const expiresAt = '2099-12-01T00:00:00.000Z'
const quoteGrant: Grant = { type: 'quotes', expiresAt, quantity: 2 }
const calculatorGrant: Grant = { type: 'calculator:session', expiresAt }

const verifiedFor = (orderId: string, grants: Grant[] = [quoteGrant]): VerifiedPermission => ({
  orderId,
  productId: 'quote',
  permissionExpiresAt: expiresAt,
  grants,
})

const storedFor = (
  orderId: string,
  token: string,
  grants: Grant[] = [quoteGrant],
): StoredPermission => ({
  orderId,
  productId: 'quote',
  token,
  permissionExpiresAt: expiresAt,
  grants,
  quoteUsed: 0,
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

const ids = (records: StoredPermission[]): string[] =>
  records.map((record) => record.orderId).sort()

beforeEach(() => {
  configurePermissionStorage(memoryPermissionStorage())
  resetPermissionStore()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('revalidación de permisos', () => {
  it('coalesce dos revalidaciones solapadas en una sola pasada', async () => {
    const storage = memoryPermissionStorage([storedFor('o-1', 'jwt-1')])
    configurePermissionStorage(storage)
    const validation = deferred<VerifiedPermission>()
    const validate = vi.fn(() => validation.promise)

    const first = initializePermissions(validate)
    const second = initializePermissions(validate)
    expect(validate).toHaveBeenCalledTimes(1)

    validation.resolve(verifiedFor('o-1'))
    await Promise.all([first, second])

    expect(validate).toHaveBeenCalledTimes(1)
    expect(ids(getPermissionsSnapshot().records)).toEqual(['o-1'])
    expect(isPermissionsReady()).toBe(true)
  })

  it('un token rechazado no vuelve al snapshot y deja la calculadora bloqueada', async () => {
    const storage = memoryPermissionStorage([
      storedFor('o-calc', 'jwt-calc', [calculatorGrant]),
    ])
    configurePermissionStorage(storage)
    const validate = vi.fn(async () => {
      throw new ApiError('PERMISSION_INVALID', 401, 'No válido.')
    })

    await Promise.all([initializePermissions(validate), initializePermissions(validate)])

    expect(getPermissionsSnapshot().records).toEqual([])
    expect(storage.read()).toEqual([])
    expect(isPermissionsReady()).toBe(true)
    expect(
      getCalculatorEntitlement(getPermissionsSnapshot(), isPermissionsReady()).status,
    ).toBe('locked')
  })

  it('conserva pendientes y tokens en vuelo cuando se compra durante la revalidación', async () => {
    const storage = memoryPermissionStorage([
      storedFor('o-valid', 'jwt-valid'),
      storedFor('o-pending', 'jwt-pending'),
    ])
    configurePermissionStorage(storage)
    const valid = deferred<VerifiedPermission>()
    const pending = deferred<VerifiedPermission>()
    const run = initializePermissions((token) =>
      token === 'jwt-valid' ? valid.promise : pending.promise,
    )

    storeValidatedPermission({
      token: 'jwt-new',
      verified: verifiedFor('o-new', [calculatorGrant]),
    })
    expect(ids(storage.read())).toEqual(['o-new', 'o-pending', 'o-valid'])

    valid.resolve(verifiedFor('o-valid'))
    pending.reject(new ApiError('NETWORK', 0, 'Sin conexión.'))
    await run

    expect(ids(getPermissionsSnapshot().records)).toEqual(['o-new', 'o-valid'])
    expect(ids(storage.read())).toEqual(['o-new', 'o-pending', 'o-valid'])
    expect(isPermissionsReady()).toBe(true)
  })

  it('no resucita un permiso borrado durante la revalidación', async () => {
    const storage = memoryPermissionStorage([storedFor('o-1', 'jwt-1')])
    configurePermissionStorage(storage)
    await initializePermissions(async () => verifiedFor('o-1'))

    const validation = deferred<VerifiedPermission>()
    const run = initializePermissions(() => validation.promise)
    removePermission('o-1')
    validation.resolve(verifiedFor('o-1'))
    await run

    expect(getPermissionsSnapshot().records).toEqual([])
    expect(storage.read()).toEqual([])
    expect(isPermissionsReady()).toBe(true)
  })

  it('conserva el quoteUsed de un consumo ocurrido durante la revalidación', async () => {
    const storage = memoryPermissionStorage([storedFor('o-q', 'jwt-q')])
    configurePermissionStorage(storage)
    await initializePermissions(async () => verifiedFor('o-q'))

    const validation = deferred<VerifiedPermission>()
    const consumption = deferred<QuoteConsumeResult>()
    const run = initializePermissions(() => validation.promise)
    const consuming = consumeQuoteGrant('o-q', () => consumption.promise)

    consumption.resolve({ consumed: true, remaining: 1 })
    await consuming
    validation.resolve(verifiedFor('o-q'))
    await run

    expect(
      getPermissionsSnapshot().records.find((record) => record.orderId === 'o-q')?.quoteUsed,
    ).toBe(1)
    expect(storage.read().find((record) => record.orderId === 'o-q')?.quoteUsed).toBe(1)
  })

  it('no escribe el consumo si el token fue reemplazado por una compra', async () => {
    const storage = memoryPermissionStorage([storedFor('o-q', 'jwt-old')])
    configurePermissionStorage(storage)
    await initializePermissions(async () => verifiedFor('o-q'))

    const consumption = deferred<QuoteConsumeResult>()
    const consuming = consumeQuoteGrant('o-q', () => consumption.promise)
    storeValidatedPermission({
      token: 'jwt-new',
      verified: verifiedFor('o-q'),
    })
    consumption.resolve({ consumed: true, remaining: 1 })
    await consuming

    const record = getPermissionsSnapshot().records.find((item) => item.orderId === 'o-q')
    expect(record?.token).toBe('jwt-new')
    expect(record?.quoteUsed).toBe(0)
  })

  it('descarta el commit y el aviso de sesión terminada tras un reset', async () => {
    const storage = memoryPermissionStorage([
      storedFor('o-calc', 'jwt-calc', [calculatorGrant]),
    ])
    configurePermissionStorage(storage)
    const validation = deferred<VerifiedPermission>()
    const run = initializePermissions(() => validation.promise)

    resetPermissionStore()
    validation.reject(new ApiError('PERMISSION_EXPIRED', 401, 'Caducado.'))
    await run

    expect(getPermissionsSnapshot().records).toEqual([])
    expect(getLastExpiredCalculatorGrant()).toBeUndefined()
    expect(isPermissionsReady()).toBe(false)
    expect(storage.read()).toHaveLength(1)
  })

  it('no activa el aviso expirado si el registro se borró durante la pasada', async () => {
    const storage = memoryPermissionStorage([
      storedFor('o-calc', 'jwt-calc', [calculatorGrant]),
    ])
    configurePermissionStorage(storage)
    await initializePermissions(async () => verifiedFor('o-calc', [calculatorGrant]))

    const validation = deferred<VerifiedPermission>()
    const run = initializePermissions(() => validation.promise)
    removePermission('o-calc')
    validation.reject(new ApiError('PERMISSION_EXPIRED', 401, 'Caducado.'))
    await run

    expect(getLastExpiredCalculatorGrant()).toBeUndefined()
    expect(getPermissionsSnapshot().records).toEqual([])
  })

  it('libera la pasada cuando una validación se cuelga', async () => {
    vi.useFakeTimers()
    const storage = memoryPermissionStorage([storedFor('o-1', 'jwt-1')])
    configurePermissionStorage(storage)
    const run = initializePermissions(() => new Promise<VerifiedPermission>(() => {}))

    await vi.advanceTimersByTimeAsync(15_000)
    await run

    expect(storage.read()).toHaveLength(1)
    expect(getPermissionsSnapshot().records).toEqual([])
    expect(isPermissionsReady()).toBe(false)

    vi.useRealTimers()
    await initializePermissions(async () => verifiedFor('o-1'))
    expect(ids(getPermissionsSnapshot().records)).toEqual(['o-1'])
    expect(isPermissionsReady()).toBe(true)
  })

  it('no rompe la pasada si un registro persistido no tiene grants', async () => {
    const malformed = {
      ...storedFor('o-bad', 'jwt-bad'),
      grants: undefined,
    } as unknown as StoredPermission
    configurePermissionStorage(memoryPermissionStorage([malformed]))

    await initializePermissions(async () => {
      throw new ApiError('PERMISSION_EXPIRED', 401, 'Caducado.')
    })

    expect(getPermissionsSnapshot().records).toEqual([])
    expect(isPermissionsReady()).toBe(true)
  })

  it('descarta registros nulos del storage sin romper la pasada', async () => {
    const malformed = null as unknown as StoredPermission
    const storage = memoryPermissionStorage([malformed, storedFor('o-1', 'jwt-1')])
    configurePermissionStorage(storage)

    await initializePermissions(async () => verifiedFor('o-1'))

    expect(ids(getPermissionsSnapshot().records)).toEqual(['o-1'])
    expect(ids(storage.read())).toEqual(['o-1'])
    expect(isPermissionsReady()).toBe(true)
  })

  it('descarta un grants con entradas nulas sin rechazar la pasada', async () => {
    const malformed = {
      ...storedFor('o-calc', 'jwt-calc'),
      grants: [null as unknown as Grant],
    } as StoredPermission
    const storage = memoryPermissionStorage([malformed])
    configurePermissionStorage(storage)

    await initializePermissions(async () => {
      throw new ApiError('PERMISSION_EXPIRED', 401, 'Caducado.')
    })

    expect(getPermissionsSnapshot().records).toEqual([])
    expect(storage.read()).toEqual([])
    expect(isPermissionsReady()).toBe(true)
  })

  it('no aplica el resultado de un orderId a otro aunque compartan token', async () => {
    const storage = memoryPermissionStorage([storedFor('o-old', 'jwt-shared')])
    configurePermissionStorage(storage)
    const validation = deferred<VerifiedPermission>()
    const run = initializePermissions(() => validation.promise)

    removePermission('o-old')
    storeValidatedPermission({
      token: 'jwt-shared',
      verified: verifiedFor('o-new', [calculatorGrant]),
    })
    validation.resolve(verifiedFor('o-old', [quoteGrant, calculatorGrant]))
    await run

    expect(getPermissionsSnapshot().records).toEqual([
      expect.objectContaining({ orderId: 'o-new', token: 'jwt-shared', grants: [calculatorGrant] }),
    ])
    expect(ids(storage.read())).toEqual(['o-new'])
    expect(isPermissionsReady()).toBe(true)
  })
})
