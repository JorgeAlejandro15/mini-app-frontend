import { useMemo } from 'react'
import { selectCatalogGrant } from './select'
import { isPermissionsReady, usePermissions } from './store'
import type { EntitlementStatus, PermissionSnapshot } from './types'

export interface CatalogEntitlement {
  status: EntitlementStatus
  token?: string
  orderId?: string
  days?: number
  expiresAt?: string
}

/** El token solo se entrega al publicar si el backend validó el permiso. */
export function getCatalogEntitlement(
  snapshot: PermissionSnapshot,
  ready = true,
  now = Date.now(),
): CatalogEntitlement {
  if (!ready) return { status: 'checking' }

  const selected = selectCatalogGrant(snapshot, now)
  if (!selected) return { status: 'locked' }

  const days = selected.grant.days
  if (days === undefined || !Number.isInteger(days) || days <= 0) {
    return { status: 'locked' }
  }

  return {
    status: 'granted',
    token: selected.record.token,
    orderId: selected.record.orderId,
    days,
    expiresAt: selected.grant.expiresAt,
  }
}

export function useCatalogEntitlement(): CatalogEntitlement {
  const snapshot = usePermissions()
  const ready = isPermissionsReady()
  return useMemo(() => getCatalogEntitlement(snapshot, ready), [snapshot, ready])
}
