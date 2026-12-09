import type { GrantType } from '../api/types'
import type { PermissionSnapshot, SelectedGrant } from './types'

function isActive(grant: { expiresAt: string }, now: number): boolean {
  return Date.parse(grant.expiresAt) > now
}

export function selectGrant(
  snapshot: PermissionSnapshot,
  type: GrantType,
  now = Date.now(),
): SelectedGrant | undefined {
  const candidates: SelectedGrant[] = []

  for (const record of snapshot.records) {
    for (const grant of record.grants) {
      if (grant.type !== type || !isActive(grant, now)) continue
      const remaining =
        type === 'quotes' && grant.quantity !== undefined
          ? grant.quantity - record.quoteUsed
          : undefined
      if (type === 'quotes' && remaining !== undefined && remaining <= 0) continue
      candidates.push({ record, grant, remaining })
    }
  }

  candidates.sort((a, b) => {
    const diff = Date.parse(a.grant.expiresAt) - Date.parse(b.grant.expiresAt)
    return type === 'calculator:session' ? -diff : diff
  })
  return candidates[0]
}

export function selectQuoteGrant(
  snapshot: PermissionSnapshot,
  now = Date.now(),
): SelectedGrant | undefined {
  return selectGrant(snapshot, 'quotes', now)
}

export function selectCalculatorGrant(
  snapshot: PermissionSnapshot,
  now = Date.now(),
): SelectedGrant | undefined {
  return selectGrant(snapshot, 'calculator:session', now)
}

export function selectCatalogGrant(
  snapshot: PermissionSnapshot,
  now = Date.now(),
): SelectedGrant | undefined {
  return selectGrant(snapshot, 'catalog:publish', now)
}
