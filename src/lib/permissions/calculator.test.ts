import { describe, expect, it, vi } from 'vitest'
import { getCalculatorEntitlement } from './calculator'
import type { Grant } from '../api/types'
import type { PermissionSnapshot, StoredPermission } from './types'

const NOW = Date.parse('2026-11-25T12:00:00.000Z')
const active = '2026-11-26T12:00:00.000Z'
const expired = '2026-11-24T12:00:00.000Z'

function record(expiresAt: string, type: Grant['type']): StoredPermission {
  return {
    orderId: 'o-1',
    productId: 'calculator',
    token: 'jwt',
    permissionExpiresAt: expiresAt,
    grants: [{ type, expiresAt }],
    quoteUsed: 0,
  }
}

function snapshot(records: StoredPermission[]): PermissionSnapshot {
  return { records }
}

function expiredGrant(at: number): Grant {
  return { type: 'calculator:session', expiresAt: new Date(at).toISOString() }
}

describe('getCalculatorEntitlement', () => {
  it('está comprobando mientras el store no ha validado los permisos', () => {
    expect(getCalculatorEntitlement(snapshot([]), false, NOW).status).toBe('checking')
  })

  it('concede solo una sesión de calculadora vigente', () => {
    const result = getCalculatorEntitlement(
      snapshot([record(active, 'calculator:session')]),
      true,
      NOW,
    )
    expect(result.status).toBe('granted')
    expect(result.expiresAt).toBe(active)
  })

  it('no concede un permiso de otra función ni uno vencido', () => {
    expect(
      getCalculatorEntitlement(snapshot([record(active, 'quotes')]), true, NOW).status,
    ).toBe('locked')
    expect(
      getCalculatorEntitlement(snapshot([record(expired, 'calculator:session')]), true, NOW).status,
    ).toBe('locked')
  })

  it('distingue nunca pagó de sesión terminada', () => {
    expect(getCalculatorEntitlement(snapshot([]), true, NOW)).toMatchObject({
      status: 'locked',
      expired: false,
    })
    expect(getCalculatorEntitlement(snapshot([]), true, NOW, expiredGrant(NOW - 1000)).expired).toBe(true)
    expect(getCalculatorEntitlement(snapshot([record(expired, 'calculator:session')]), true, NOW).expired).toBe(true)
  })

  it('elige el grant activo de vencimiento más lejano', () => {
    const later = NOW + 60 * 60_000
    const r = snapshot([
      record(new Date(later).toISOString(), 'calculator:session'),
      record(new Date(NOW + 35 * 60_000).toISOString(), 'calculator:session'),
    ])
    expect(getCalculatorEntitlement(r, true, NOW).expiresAt).toBe(new Date(later).toISOString())
  })

  it('pasa a expired al vencer con temporizadores falsos', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(NOW)
      const s = snapshot([record(new Date(NOW + 35 * 60_000).toISOString(), 'calculator:session')])
      expect(getCalculatorEntitlement(s, true).status).toBe('granted')
      vi.setSystemTime(NOW + 35 * 60_000 + 1)
      expect(getCalculatorEntitlement(s, true).expired).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
