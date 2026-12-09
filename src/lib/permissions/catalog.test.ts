import { describe, expect, it } from 'vitest'
import { getCatalogEntitlement } from './catalog'
import type { Grant } from '../api/types'
import type { PermissionSnapshot, StoredPermission } from './types'

const NOW = Date.parse('2026-11-26T12:00:00.000Z')
const later = '2026-12-01T00:00:00.000Z'
const sooner = '2026-11-27T00:00:00.000Z'
const past = '2026-11-25T00:00:00.000Z'

function record(orderId: string, grants: Grant[]): StoredPermission {
  return {
    orderId,
    productId: 'catalog-30d',
    token: `jwt-${orderId}`,
    permissionExpiresAt: later,
    grants,
    quoteUsed: 0,
  }
}

function snapshot(records: StoredPermission[]): PermissionSnapshot {
  return { records }
}

describe('getCatalogEntitlement', () => {
  it('está comprobando mientras no estén listos los permisos', () => {
    expect(getCatalogEntitlement(snapshot([]), false, NOW)).toEqual({ status: 'checking' })
  })

  it('concede un grant catalog:publish vigente con días', () => {
    const grant: Grant = { type: 'catalog:publish', expiresAt: later, days: 30 }
    expect(getCatalogEntitlement(snapshot([record('o-1', [grant])]), true, NOW)).toEqual({
      status: 'granted',
      token: 'jwt-o-1',
      orderId: 'o-1',
      days: 30,
      expiresAt: later,
    })
  })

  it('ignora grants de cotización y calculadora', () => {
    const snapshotWithOthers = snapshot([
      record('o-1', [{ type: 'quotes', expiresAt: later, quantity: 2 }]),
      record('o-2', [{ type: 'calculator:session', expiresAt: later }]),
    ])
    expect(getCatalogEntitlement(snapshotWithOthers, true, NOW)).toEqual({ status: 'locked' })
  })

  it('no concede un grant caducado', () => {
    const grant: Grant = { type: 'catalog:publish', expiresAt: past, days: 30 }
    expect(getCatalogEntitlement(snapshot([record('o-1', [grant])]), true, NOW)).toEqual({
      status: 'locked',
    })
  })

  it('exige días enteros positivos', () => {
    for (const days of [undefined, 0, 1.5]) {
      const grant: Grant = { type: 'catalog:publish', expiresAt: later, ...(days !== undefined ? { days } : {}) }
      expect(getCatalogEntitlement(snapshot([record('o-1', [grant])]), true, NOW)).toEqual({
        status: 'locked',
      })
    }
  })

  it('elige el grant con caducidad más próxima', () => {
    const laterRecord = record('o-later', [
      { type: 'catalog:publish', expiresAt: later, days: 30 },
    ])
    const soonerRecord = record('o-sooner', [
      { type: 'catalog:publish', expiresAt: sooner, days: 90 },
    ])
    const result = getCatalogEntitlement(snapshot([laterRecord, soonerRecord]), true, NOW)
    expect(result.orderId).toBe('o-sooner')
    expect(result.days).toBe(90)
  })
})
