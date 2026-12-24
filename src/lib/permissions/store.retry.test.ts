import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import {
  configurePermissionStorage,
  getPermissionsSnapshot,
  initializePermissions,
  isPermissionsReady,
  resetPermissionStore,
} from './store'
import { memoryPermissionStorage } from './storage'
import type { StoredPermission } from './types'

const expiresAt = '2099-12-01T00:00:00.000Z'
const record: StoredPermission = {
  orderId: 'o-1',
  productId: 'quote',
  token: 'jwt-pagado',
  permissionExpiresAt: expiresAt,
  grants: [{ type: 'quotes', expiresAt, quantity: 1 }],
  quoteUsed: 0,
}
describe('initializePermissions con error transitorio', () => {
  beforeEach(() => {
    configurePermissionStorage(memoryPermissionStorage([record]))
    resetPermissionStore()
  })

  it('no borra un permiso pagado cuando el backend no responde', async () => {
    const storage = memoryPermissionStorage([record])
    configurePermissionStorage(storage)
    const validate = vi.fn(async () => {
      throw new ApiError('NETWORK', 0, 'Sin conexión.')
    })

    await initializePermissions(validate)

    expect(storage.read()).toHaveLength(1)
    expect(getPermissionsSnapshot().records).toHaveLength(0)
    expect(isPermissionsReady()).toBe(true)
  })

  it('vuelve a validar un permiso pendiente en la siguiente inicialización', async () => {
    const storage = memoryPermissionStorage([record])
    configurePermissionStorage(storage)
    const failing = vi.fn(async () => {
      throw new ApiError('NETWORK', 0, 'Sin conexión.')
    })

    await initializePermissions(failing)
    expect(isPermissionsReady()).toBe(true)
    expect(getPermissionsSnapshot().records).toHaveLength(0)

    await initializePermissions(async () => ({
      orderId: record.orderId,
      productId: record.productId,
      permissionExpiresAt: record.permissionExpiresAt,
      grants: record.grants,
    }))

    expect(getPermissionsSnapshot().records).toHaveLength(1)
    expect(isPermissionsReady()).toBe(true)
  })

  it('expone locked y no checking cuando hay un permiso pendiente sin validar', async () => {
    const { getCatalogEntitlement } = await import('./catalog')
    configurePermissionStorage(memoryPermissionStorage([record]))

    await initializePermissions(async () => {
      throw new ApiError('NETWORK', 0, 'Sin conexión.')
    })

    expect(
      getCatalogEntitlement(getPermissionsSnapshot(), isPermissionsReady()),
    ).toEqual({ status: 'locked' })
  })

  it('sí descarta un permiso rechazado por el backend', async () => {
    const storage = memoryPermissionStorage([record])
    configurePermissionStorage(storage)

    await initializePermissions(async () => {
      throw new ApiError('PERMISSION_INVALID', 401, 'No válido.')
    })

    expect(storage.read()).toHaveLength(0)
    expect(isPermissionsReady()).toBe(true)
  })
})
