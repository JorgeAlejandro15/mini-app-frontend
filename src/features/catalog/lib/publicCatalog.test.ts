import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../lib/api/client'
import type { PublishedCatalogResponse } from '../types'
import {
  catalogDocumentTitle,
  catalogSlugFromPath,
  isValidCatalogSlug,
  parsePublicCatalog,
  publicCatalogErrorState,
} from './publicCatalog'

const slug = 'A'.repeat(22)

const response = (): PublishedCatalogResponse => ({
  schemaVersion: 1,
  slug,
  publishedAt: '2026-11-26T00:00:00.000Z',
  expiresAt: '2026-12-26T00:00:00.000Z',
  catalog: {
    businessName: 'Taller Sur',
    description: 'Ropa hecha a mano',
    currency: 'CUP',
    contactWhatsapp: '+535551234',
    categories: ['Ropa'],
    products: [
      {
        id: 'p1',
        name: 'Camisa',
        description: 'De algodón',
        price: '120.00',
        category: 'Ropa',
        image: 'data:image/png;base64,AAAA',
      },
    ],
  },
})

function expectInvalid(body: PublishedCatalogResponse, newId?: () => string): void {
  try {
    parsePublicCatalog(body, newId)
    throw new Error('No lanzó')
  } catch (error) {
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('INVALID_RESPONSE')
  }
}

describe('catalogSlugFromPath', () => {
  it('extrae el slug de la ruta pública', () => {
    expect(catalogSlugFromPath('/catalogo/abc')).toBe('abc')
    expect(catalogSlugFromPath('/catalogo/abc/')).toBe('abc')
    expect(catalogSlugFromPath('/catalogo')).toBe('')
    expect(catalogSlugFromPath('/')).toBeNull()
  })

  it('decodifica el segmento sin lanzar con un % malformado', () => {
    expect(catalogSlugFromPath('/catalogo/a%20b')).toBe('a b')
    expect(catalogSlugFromPath('/catalogo/a%zz')).toBe('a%zz')
  })
})

describe('isValidCatalogSlug', () => {
  it('acepta 22 caracteres alfanuméricos, guion o guion bajo', () => {
    expect(isValidCatalogSlug(slug)).toBe(true)
    expect(isValidCatalogSlug('A'.repeat(21))).toBe(false)
    expect(isValidCatalogSlug('A'.repeat(23))).toBe(false)
    expect(isValidCatalogSlug('$'.repeat(22))).toBe(false)
  })
})

describe('parsePublicCatalog', () => {
  it('conserva la información del catálogo y del producto', () => {
    const parsed = parsePublicCatalog(response())
    expect(parsed.slug).toBe(slug)
    expect(parsed.publishedAt).toBe(response().publishedAt)
    expect(parsed.expiresAt).toBe(response().expiresAt)
    expect(parsed.catalog.description).toBe('Ropa hecha a mano')
    expect(parsed.catalog.contactWhatsapp).toBe('+535551234')
    expect(parsed.catalog.products[0]).toEqual({
      id: 'p1',
      name: 'Camisa',
      description: 'De algodón',
      price: '120.00',
      category: 'Ropa',
      image: 'data:image/png;base64,AAAA',
    })
  })

  it('rellena ids faltantes y reemplaza duplicados', () => {
    let counter = 0
    const newId = () => `new-${++counter}`
    const body = response()
    body.catalog.products = [
      { name: 'A', price: '1' },
      { id: 'p1', name: 'B', price: '1' },
      { id: 'p1', name: 'C', price: '1' },
    ]
    const parsed = parsePublicCatalog(body, newId)
    expect(parsed.catalog.products.map((product) => product.id)).toEqual(['new-1', 'p1', 'new-2'])
  })

  it('rechaza moneda, precio, imagen y número de productos inválidos', () => {
    const currency = response()
    currency.catalog.currency = 'XXX' as PublishedCatalogResponse['catalog']['currency']
    expectInvalid(currency)

    const price = response()
    price.catalog.products[0].price = 'abc'
    expectInvalid(price)

    const image = response()
    image.catalog.products[0].image = 'https://example.com/foto.png'
    expectInvalid(image)

    const gif = response()
    gif.catalog.products[0].image = 'data:image/gif;base64,AAAA'
    expectInvalid(gif)

    const many = response()
    many.catalog.products = Array.from({ length: 21 }, (_, index) => ({
      id: `p${index}`,
      name: 'Producto',
      price: '1',
    }))
    expectInvalid(many)
  })
})

describe('catalogDocumentTitle', () => {
  it('usa el nombre del negocio o un título neutro', () => {
    expect(catalogDocumentTitle('Taller Sur')).toBe('Taller Sur · Catálogo')
    expect(catalogDocumentTitle('')).toBe('Catálogo')
  })
})

describe('publicCatalogErrorState', () => {
  it('distingue enlaces no encontrados, caducados y errores transitorios', () => {
    expect(publicCatalogErrorState(new ApiError('CATALOG_NOT_FOUND', 404, 'No.'))).toMatchObject({
      status: 'not-found',
      retryable: false,
    })
    expect(publicCatalogErrorState(new ApiError('CATALOG_EXPIRED', 410, 'Caducado.'))).toMatchObject({
      status: 'expired',
      retryable: false,
    })
    for (const code of ['NETWORK', 'SERVICE_UNAVAILABLE', 'RATE_LIMITED']) {
      expect(publicCatalogErrorState(new ApiError(code, 500, 'Error.'))).toMatchObject({
        status: 'error',
        retryable: true,
      })
    }
    expect(publicCatalogErrorState(new ApiError('INVALID_RESPONSE', 0, 'Inválido.'))).toMatchObject({
      status: 'error',
      retryable: false,
    })
  })
})
