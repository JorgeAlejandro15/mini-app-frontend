import { useEffect, useMemo, useState } from 'react'
import type { Grant } from '../api/types'
import {
  getLastExpiredCalculatorGrant,
  getPermissionsSnapshot,
  isPermissionsReady,
  usePermissions,
} from './store'
import type { EntitlementStatus, PermissionSnapshot } from './types'

export interface CalculatorEntitlement {
  status: EntitlementStatus
  expired: boolean
  expiresAt?: string
  remainingMs?: number
}

function calculatorGrants(snapshot: PermissionSnapshot): Grant[] {
  const grants: Grant[] = []
  for (const record of snapshot.records) {
    if (!Array.isArray(record.grants)) continue
    for (const grant of record.grants) {
      if (typeof grant?.type !== 'string' || typeof grant.expiresAt !== 'string') continue
      if (grant.type === 'calculator:session') grants.push(grant)
    }
  }
  return grants
}

export function getCalculatorEntitlement(
  snapshot: PermissionSnapshot,
  ready = true,
  now = Date.now(),
  expiredGrant?: Grant,
): CalculatorEntitlement {
  if (!ready) return { status: 'checking', expired: false }

  const active = calculatorGrants(snapshot)
    .filter(grant => Date.parse(grant.expiresAt) > now)
    .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt))
  const selected = active[0]

  if (selected) {
    return {
      status: 'granted',
      expired: false,
      expiresAt: selected.expiresAt,
      remainingMs: Math.max(0, Date.parse(selected.expiresAt) - now),
    }
  }

  const hasExpired = calculatorGrants(snapshot).some(
    grant => Date.parse(grant.expiresAt) <= now,
  )

  return {
    status: 'locked',
    expired: hasExpired || Boolean(expiredGrant),
    expiresAt: expiredGrant?.expiresAt,
  }
}

/** Comprobación puntual para el momento de entregar un archivo ya generado. */
export function currentCalculatorEntitlement(now = Date.now()): CalculatorEntitlement {
  return getCalculatorEntitlement(
    getPermissionsSnapshot(),
    isPermissionsReady(),
    now,
    getLastExpiredCalculatorGrant(),
  )
}

export function useCalculatorEntitlement(): CalculatorEntitlement {
  const snapshot = usePermissions()
  const [now, setNow] = useState(() => Date.now())
  const trackedExpiry = calculatorGrants(snapshot)
    .filter(grant => Date.parse(grant.expiresAt) > now)
    .sort((a, b) => Date.parse(b.expiresAt) - Date.parse(a.expiresAt))[0]?.expiresAt

  useEffect(() => {
    const update = () => setNow(Date.now())
    const interval = window.setInterval(update, 30_000)
    let timeout: number | undefined
    if (trackedExpiry) {
      const untilExpiry = Date.parse(trackedExpiry) - Date.now()
      if (untilExpiry > 0) {
        timeout = window.setTimeout(() => setNow(Date.parse(trackedExpiry) + 1), untilExpiry)
      }
    }
    window.addEventListener('visibilitychange', update)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(interval)
      if (timeout !== undefined) window.clearTimeout(timeout)
      window.removeEventListener('visibilitychange', update)
      window.removeEventListener('focus', update)
    }
  }, [trackedExpiry])

  const ready = isPermissionsReady()
  const expiredGrant = getLastExpiredCalculatorGrant()

  return useMemo(
    () => getCalculatorEntitlement(snapshot, ready, now, expiredGrant),
    [snapshot, ready, now, expiredGrant],
  )
}
