import { describe, expect, it } from 'vitest'
import type { Catalog, CatalogProduct } from '../types'
import {
  CATALOG_EXPORT_KIND,
  CATALOG_EXPORT_SCHEMA_VERSION,
  CatalogImportError,
  exportCatalogJson,
  importCatalogJson,
} from './importExport'

const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: 'p1',
  name: 'Camisa',
  description: '',
  price: '120',
  category: '',
  ...overrides,
})

const catalog = (overrides: Partial<Catalog> = {}): Catalog => ({
  businessName: 'Taller Sur',
  description: '',
  currency: 'CUP',
  contactWhatsapp: '',
  products: [product()],
  ...overrides,
})

function expectImportError(text: string, code: string, newId?: () => string): void {
  try {
    importCatalogJson(text, newId)
    throw new Error('No lanzó')
  } catch (error) {
    expect(error).toBeInstanceOf(CatalogImportError)
    expect((error as CatalogImportError).code).toBe(code)
  }
}

const bigImage = `data:image/jpeg;base64,${'A'.repeat(1_866_668)}`

describe('exportCatalogJson', () => {
  it('produce el envoltorio con fecha fija y el DTO del catálogo', () => {
    const exported = JSON.parse(
      exportCatalogJson(catalog(), new Date('2026-11-26T12:00:00.000Z')),
    ) as Record<string, unknown>
    expect(exported).toEqual({
      schemaVersion: CATALOG_EXPORT_SCHEMA_VERSION,
      kind: CATALOG_EXPORT_KIND,
      exportedAt: '2026-11-26T12:00:00.000Z',
      catalog: {
        businessName: 'Taller Sur',
        currency: 'CUP',
        products: [{ id: 'p1', name: 'Camisa', price: '120.00' }],
      },
    })
  })
})

describe('importCatalogJson', () => {
  it('recupera ids, precios normalizados y campos vacíos', () => {
    const original = catalog({
      products: [product({ price: '120,5', category: 'Ropa' })],
    })
    const imported = importCatalogJson(exportCatalogJson(original))
    expect(imported).toEqual({
      businessName: 'Taller Sur',
      description: '',
      currency: 'CUP',
      contactWhatsapp: '',
      products: [product({ price: '120.50', category: 'Ropa' })],
    })
  })

  it('acepta el catálogo en crudo', () => {
    const imported = importCatalogJson(JSON.stringify(catalog()))
    expect(imported.businessName).toBe('Taller Sur')
    expect(imported.products[0].name).toBe('Camisa')
  })

  it('acepta el envoltorio de un catálogo publicado', () => {
    const wrapper = {
      schemaVersion: 1,
      slug: 'A'.repeat(22),
      publishedAt: '2026-11-26T12:00:00.000Z',
      expiresAt: '2026-12-26T00:00:00.000Z',
      catalog: catalog(),
    }
    expect(importCatalogJson(JSON.stringify(wrapper)).products).toHaveLength(1)
  })

  it('ignora campos desconocidos', () => {
    const withExtras = { ...catalog(), intruso: 'no', products: [{ ...product(), intruso: 1 }] }
    const imported = importCatalogJson(JSON.stringify(withExtras))
    expect(imported).not.toHaveProperty('intruso')
    expect(imported.products[0]).not.toHaveProperty('intruso')
  })

  it('rechaza JSON inválido y texto mayor que 5 MiB', () => {
    expectImportError('{ no json', 'INVALID_JSON')
    expectImportError(`"${'x'.repeat(5 * 1024 * 1024)}"`, 'TOO_LARGE')
  })

  it('rechaza una raíz no objeto y campos obligatorios ausentes', () => {
    expectImportError('[]', 'INVALID_CATALOG')
    for (const field of ['businessName', 'products', 'currency']) {
      const value = catalog() as unknown as Record<string, unknown>
      delete value[field]
      expectImportError(JSON.stringify(value), 'INVALID_CATALOG')
    }
  })

  const invalidCases: { name: string; change: (value: Catalog) => void }[] = [
    { name: '0 productos', change: (c) => { c.products = [] } },
    {
      name: '21 productos',
      change: (c) => { c.products = Array.from({ length: 21 }, (_, i) => product({ id: `p${i}` })) },
    },
    { name: 'precio 0', change: (c) => { c.products[0].price = '0' } },
    { name: 'precio -1', change: (c) => { c.products[0].price = '-1' } },
    { name: 'precio 1,999', change: (c) => { c.products[0].price = '1,999' } },
    { name: 'precio abc', change: (c) => { c.products[0].price = 'abc' } },
    { name: 'moneda XXX', change: (c) => { c.currency = 'XXX' as Catalog['currency'] } },
    { name: 'WhatsApp 123', change: (c) => { c.contactWhatsapp = '123' } },
    { name: 'imagen remota', change: (c) => { c.products[0].image = 'https://example.com/f.png' } },
    { name: 'imagen SVG', change: (c) => { c.products[0].image = 'data:image/svg+xml;base64,AAAA' } },
    { name: 'imagen GIF', change: (c) => { c.products[0].image = 'data:image/gif;base64,AAAA' } },
    { name: 'imagen malformada', change: (c) => { c.products[0].image = 'data:image/png;base64,***' } },
    { name: 'imagen >1,5 MB', change: (c) => { c.products[0].image = `data:image/png;base64,${'A'.repeat(2_048_002)}=` } },
  ]

  for (const { name, change } of invalidCases) {
    it(`rechaza ${name}`, () => {
      const value = catalog()
      change(value)
      expectImportError(JSON.stringify(value), 'INVALID_CATALOG')
    })
  }

  it('rechaza tipos inesperados en campos opcionales', () => {
    const wrongCategory = { ...catalog(), products: [{ ...product(), category: {} }] }
    const wrongPrice = { ...catalog(), products: [{ ...product(), price: 12 }] }
    expectImportError(JSON.stringify(wrongCategory), 'INVALID_CATALOG')
    expectImportError(JSON.stringify(wrongPrice), 'INVALID_CATALOG')
  })

  it('genera ids nuevos para los faltantes y duplicados', () => {
    let counter = 0
    const newId = () => `new-${++counter}`
    const value = catalog({
      products: [product({ id: 'p1' }), product({ id: '' }), product({ id: 'p1' })],
    })
    const imported = importCatalogJson(JSON.stringify(value), newId)
    expect(imported.products.map((item) => item.id)).toEqual(['p1', 'new-1', 'new-2'])
  })

  it('rechaza un catálogo de cuatro imágenes grandes', () => {
    const value = catalog({
      products: Array.from({ length: 4 }, (_, index) =>
        product({ id: `p${index}`, image: bigImage }),
      ),
    })
    expectImportError(JSON.stringify(value), 'TOO_LARGE')
  })
})
