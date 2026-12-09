import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CatalogPayload, PublishedCatalogResponse } from '../../features/catalog/types'
import { fetchPublicCatalog, publishCatalog } from './catalogs'
import { ApiError } from './client'

const slug = 'A'.repeat(22)
const published: PublishedCatalogResponse = {
  schemaVersion: 1,
  slug,
  publishedAt: '2026-11-26T00:00:00.000Z',
  expiresAt: '2026-12-26T00:00:00.000Z',
  catalog: {
    businessName: 'Taller Sur',
    currency: 'CUP',
    products: [{ name: 'Camisa', price: '120.00' }],
  },
}

const payload: CatalogPayload = {
  businessName: 'Taller Sur',
  currency: 'CUP',
  products: [{ name: 'Camisa', price: '120.00' }],
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('publishCatalog', () => {
  it('envía Bearer y el DTO y devuelve la publicación', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        slug,
        publicUrl: `http://localhost:5173/catalogo/${slug}`,
        expiresAt: published.expiresAt,
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await publishCatalog('jwt-1', payload)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/catalogs/publish')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer jwt-1')
    expect(JSON.parse(init.body as string)).toEqual(payload)
    expect(result.slug).toBe(slug)
  })

  it('rechaza una respuesta sin la forma esperada', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ slug: 'corto' })))

    await expect(publishCatalog('jwt-1', payload)).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
    })
  })

  it('propaga los errores del backend', async () => {
    for (const [status, code] of [
      [409, 'PERMISSION_ALREADY_USED'],
      [401, 'PERMISSION_INVALID'],
      [410, 'PERMISSION_EXPIRED'],
    ] as const) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(jsonResponse({ code, message: 'No permitido.' }, status)),
      )
      await expect(publishCatalog('jwt-1', payload)).rejects.toMatchObject({ code, status })
    }
  })
})

describe('fetchPublicCatalog', () => {
  it('pide el slug codificado y devuelve la respuesta válida', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(published))
    vi.stubGlobal('fetch', fetchMock)

    const result = await fetchPublicCatalog(slug)

    const [url] = fetchMock.mock.calls[0] as [string]
    expect(url).toBe(`http://localhost:3000/api/catalogs/${slug}`)
    expect(result.schemaVersion).toBe(1)
  })

  it('codifica caracteres especiales en el slug', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ ...published, slug: 'a b' }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await fetchPublicCatalog('a b')

    const [url] = fetchMock.mock.calls[0] as [string]
    expect(url).toBe('http://localhost:3000/api/catalogs/a%20b')
  })

  const invalidCases: { name: string; body: unknown }[] = [
    { name: 'schemaVersion 2', body: { ...published, schemaVersion: 2 } },
    { name: 'slug distinto', body: { ...published, slug: 'B'.repeat(22) } },
    { name: 'fecha inválida', body: { ...published, expiresAt: 'no-es-fecha' } },
    { name: 'catálogo no objeto', body: { ...published, catalog: 'no' } },
    { name: 'productos no array', body: { ...published, catalog: { ...published.catalog, products: {} } } },
    { name: 'productos vacíos', body: { ...published, catalog: { ...published.catalog, products: [] } } },
  ]

  for (const { name, body } of invalidCases) {
    it(`rechaza ${name}`, async () => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body)))
      await expect(fetchPublicCatalog(slug)).rejects.toBeInstanceOf(ApiError)
      await expect(fetchPublicCatalog(slug)).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
    })
  }

  it('propaga no encontrado y caducado', async () => {
    for (const [status, code] of [
      [404, 'CATALOG_NOT_FOUND'],
      [410, 'CATALOG_EXPIRED'],
    ] as const) {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(jsonResponse({ code, message: 'No disponible.' }, status)),
      )
      await expect(fetchPublicCatalog(slug)).rejects.toMatchObject({ code, status })
    }
  })
})
