import { describe, expect, it } from 'vitest'
import { getQuoteEntitlement } from './quote'
import type { PermissionSnapshot, StoredPermission } from './types'

const NOW = Date.parse('2026-11-25T12:00:00.000Z')
const active = '2026-11-26T12:00:00.000Z'
const expired = '2026-11-24T12:00:00.000Z'

function record(
  type: StoredPermission['grants'][number]['type'],
  expiresAt: string,
  quantity = 2,
  quoteUsed = 0,
): StoredPermission {
  return {
    orderId: 'o-1',
    productId: 'entrepreneur-pack',
    token: 'jwt',
    permissionExpiresAt: expiresAt,
    grants: [{ type, expiresAt, quantity }],
    quoteUsed,
  }
}

function snapshot(records: StoredPermission[]): PermissionSnapshot {
  return { records }
}

describe('getQuoteEntitlement', () => {
  it('está comprobando hasta que el backend valida los permisos', () => {
    expect(getQuoteEntitlement(snapshot([]), false, NOW).status).toBe('checking')
  })

  it('devuelve las descargas restantes del pack validado', () => {
    const result = getQuoteEntitlement(snapshot([record('quotes', active, 5, 2)]), true, NOW)
    expect(result.status).toBe('granted')
    expect(result.remaining).toBe(3)
    expect(result.expiresAt).toBe(active)
  })

  it('se bloquea cuando no quedan descargas o el permiso venció', () => {
    expect(getQuoteEntitlement(snapshot([record('quotes', active, 2, 2)]), true, NOW).status).toBe('locked')
    expect(getQuoteEntitlement(snapshot([record('quotes', expired, 5, 0)]), true, NOW).status).toBe('locked')
  })

  it('no concede acceso con un permiso de catálogo', () => {
    const result = getQuoteEntitlement(
      snapshot([record('catalog:publish', active, 1, 0)]),
      true,
      NOW,
    )
    expect(result.status).toBe('locked')
  })
})
