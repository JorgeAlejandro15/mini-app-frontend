import { useMemo } from 'react'
import { selectQuoteGrant } from './select'
import { isPermissionsReady, usePermissions } from './store'
import type { EntitlementStatus, PermissionSnapshot } from './types'

export interface QuoteEntitlement {
  status: EntitlementStatus
  remaining: number
  expiresAt?: string
  orderId?: string
}

/**
 * El backend es la única fuente del permiso: el token guardado en sessionStorage
 * solo cuenta si ha sido validado contra `/api/payments/permission`.
 */
export function getQuoteEntitlement(
  snapshot: PermissionSnapshot,
  ready = true,
  now = Date.now(),
): QuoteEntitlement {
  if (!ready) return { status: 'checking', remaining: 0 }
  const selected = selectQuoteGrant(snapshot, now)
  if (!selected) return { status: 'locked', remaining: 0 }
  return {
    status: 'granted',
    remaining: selected.remaining ?? 0,
    expiresAt: selected.grant.expiresAt,
    orderId: selected.record.orderId,
  }
}

export function useQuoteEntitlement(): QuoteEntitlement {
  const snapshot = usePermissions()
  return useMemo(() => getQuoteEntitlement(snapshot, isPermissionsReady()), [snapshot])
}
