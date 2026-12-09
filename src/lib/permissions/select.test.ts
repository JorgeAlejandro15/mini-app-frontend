import { describe, expect, it } from 'vitest'
import { selectCalculatorGrant, selectCatalogGrant, selectQuoteGrant } from './select'
import type { PermissionSnapshot, StoredPermission } from './types'

const NOW = Date.parse('2026-11-25T12:00:00.000Z')
const later = '2026-12-01T00:00:00.000Z'
const sooner = '2026-11-26T00:00:00.000Z'
const past = '2026-11-24T00:00:00.000Z'

function record(
  orderId: string,
  grants: StoredPermission['grants'],
  quoteUsed = 0,
): StoredPermission {
  return {
    orderId,
    productId: 'entrepreneur-pack',
    token: `jwt-${orderId}`,
    permissionExpiresAt: later,
    grants,
    quoteUsed,
  }
}

function snapshot(records: StoredPermission[]): PermissionSnapshot {
  return { records }
}

describe('selectQuoteGrant', () => {
  it('no concede un grant de otro tipo', () => {
    const result = selectQuoteGrant(
      snapshot([record('o-1', [{ type: 'catalog:publish', expiresAt: later, days: 30 }])]),
      NOW,
    )
    expect(result).toBeUndefined()
  })

  it('no concede un grant vencido', () => {
    const result = selectQuoteGrant(
      snapshot([record('o-2', [{ type: 'quotes', expiresAt: past, quantity: 5 }])]),
      NOW,
    )
    expect(result).toBeUndefined()
  })

  it('elige el permiso con descargas restantes y expiración más próxima', () => {
    const result = selectQuoteGrant(
      snapshot([
        record('agotado', [{ type: 'quotes', expiresAt: past, quantity: 1 }], 1),
        record('tarde', [{ type: 'quotes', expiresAt: later, quantity: 5 }]),
        record('pronto', [{ type: 'quotes', expiresAt: sooner, quantity: 3 }]),
      ]),
      NOW,
    )

    expect(result?.record.orderId).toBe('pronto')
    expect(result?.remaining).toBe(3)
  })
})

describe('selectCalculatorGrant', () => {
  it('no concede un grant de cotizaciones', () => {
    const result = selectCalculatorGrant(
      snapshot([record('o-3', [{ type: 'quotes', expiresAt: later, quantity: 1 }])]),
      NOW,
    )
    expect(result).toBeUndefined()
  })

  it('elige la sesión de calculadora con vencimiento más lejano', () => {
    const result = selectCalculatorGrant(
      snapshot([
        record('pronto', [{ type: 'calculator:session', expiresAt: sooner }]),
        record('tarde', [{ type: 'calculator:session', expiresAt: later }]),
      ]),
      NOW,
    )
    expect(result?.record.orderId).toBe('tarde')
  })

  it('concede una sesión de calculadora vigente', () => {
    const result = selectCalculatorGrant(
      snapshot([
        record('o-4', [{ type: 'calculator:session', expiresAt: sooner }]),
      ]),
      NOW,
    )
    expect(result?.record.orderId).toBe('o-4')
  })
})

describe('selectCatalogGrant', () => {
  it('no concede otros tipos de grant', () => {
    const others = snapshot([
      record('o-5', [{ type: 'quotes', expiresAt: later, quantity: 1 }]),
      record('o-6', [{ type: 'calculator:session', expiresAt: later }]),
    ])
    expect(selectCatalogGrant(others, NOW)).toBeUndefined()
  })

  it('concede un grant catalog:publish vigente', () => {
    const result = selectCatalogGrant(
      snapshot([
        record('o-7', [{ type: 'catalog:publish', expiresAt: later, days: 30 }]),
      ]),
      NOW,
    )
    expect(result?.record.orderId).toBe('o-7')
    expect(result?.grant.days).toBe(30)
  })
})
