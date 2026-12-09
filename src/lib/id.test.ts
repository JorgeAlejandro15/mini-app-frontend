import { afterEach, expect, test, vi } from 'vitest'
import { createCommerceItem } from '../features/calculator/constants'
import { createEmptyCatalog } from '../features/catalog/lib/catalog'
import { importCatalogJson } from '../features/catalog/lib/importExport'
import { parsePublicCatalog } from '../features/catalog/lib/publicCatalog'
import type { PublishedCatalogResponse } from '../features/catalog/types'
import { createQuoteItem } from '../features/quote/constants'
import { createId } from './id'

const realCrypto = globalThis.crypto
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

/** Así se ve `crypto` en http://IP-de-la-LAN:5173 (origen no seguro). */
function stubInsecureOrigin(): void {
  vi.stubGlobal('crypto', {
    getRandomValues: (a: Uint8Array<ArrayBuffer>) => realCrypto.getRandomValues(a),
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

test('crea un catálogo vacío sin crypto.randomUUID (http://IP-de-la-LAN)', () => {
  stubInsecureOrigin()

  expect(createEmptyCatalog().products[0]?.id).toMatch(uuid)
})

test('crea productos y ítems de cotización sin crypto.randomUUID', () => {
  stubInsecureOrigin()

  expect(createCommerceItem().id).toMatch(uuid)
  expect(createQuoteItem().id).toMatch(uuid)
})

test('importa un catálogo JSON sin crypto.randomUUID', () => {
  stubInsecureOrigin()

  const json = JSON.stringify({
    businessName: 'Taller Sur',
    currency: 'CUP',
    products: [{ id: 'p1', name: 'Camisa', price: '120' }],
  })

  expect(importCatalogJson(json).products[0]?.id).toBe('p1')
})

test('lee un catálogo público sin crypto.randomUUID', () => {
  stubInsecureOrigin()

  const response: PublishedCatalogResponse = {
    schemaVersion: 1,
    slug: 'A'.repeat(22),
    publishedAt: '2026-11-26T00:00:00.000Z',
    expiresAt: '2026-12-26T00:00:00.000Z',
    catalog: {
      businessName: 'Taller Sur',
      currency: 'CUP',
      products: [
        { id: 'p1', name: 'Camisa', price: '120.00' },
        { id: 'p1', name: 'Pantalón', price: '150.00' },
      ],
    },
  }

  const parsed = parsePublicCatalog(response)
  expect(parsed.catalog.products[0]?.id).toBe('p1')
  expect(parsed.catalog.products[1]?.id).toMatch(uuid)
})

test('genera ids únicos con formato UUID v4 sin crypto.randomUUID', () => {
  stubInsecureOrigin()

  const first = createId()
  const second = createId()

  expect(first).toMatch(uuid)
  expect(second).toMatch(uuid)
  expect(second).not.toBe(first)
})

test('lanza un error claro cuando crypto no existe', () => {
  vi.stubGlobal('crypto', undefined)

  expect(() => createId()).toThrow(/crypto/i)
})
