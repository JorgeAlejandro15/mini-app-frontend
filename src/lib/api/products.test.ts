import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Product } from './types'
import { clearProductsCache, fetchProducts } from './products'

function productsResponse(): Response {
  return new Response(
    JSON.stringify({
      products: [
        {
          id: 'quote',
          name: 'Cotización PDF',
          description: 'Genera una cotización PDF.',
          priceCents: 15,
          price: '0.15',
          currency: 'USD',
          grants: [],
        },
      ],
    }),
    { status: 200, headers: { 'content-type': 'application/json' } },
  )
}

const expiresAt = '2099-12-01T00:00:00.000Z'
const validProduct = {
  id: 'quote',
  name: 'Cotización PDF',
  description: 'Genera una cotización PDF.',
  priceCents: 15,
  price: '0.15',
  currency: 'USD',
  grants: [],
}

function responseWith(products: unknown[]): Response {
  return new Response(JSON.stringify({ products }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  clearProductsCache()
})

describe('fetchProducts', () => {
  it('una sola petición para dos llamadas', async () => {
    clearProductsCache()
    const fetchMock = vi.fn().mockResolvedValue(productsResponse())
    vi.stubGlobal('fetch', fetchMock)

    const first = await fetchProducts()
    const second = await fetchProducts()

    expect(first).toEqual(second)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('vuelve a consultar después de limpiar la caché', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(productsResponse()))
    vi.stubGlobal('fetch', fetchMock)

    await fetchProducts()
    clearProductsCache()
    await fetchProducts()

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('devuelve productos con precio como texto del backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(productsResponse()))

    const products: Product[] = await fetchProducts()

    expect(products[0]).toMatchObject({ id: 'quote', price: '0.15', priceCents: 15 })
  })

  it('acepta los grants del catálogo con ttlMinutes', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        responseWith([
          {
            ...validProduct,
            grants: [
              { type: 'calculator:session', ttlMinutes: 35 },
              { type: 'quotes', quantity: 1, ttlMinutes: 1440 },
              { type: 'catalog:publish', days: 30, ttlMinutes: 10080, publishBeforeDays: 7 },
            ],
          },
        ]),
      ),
    )

    const products: Product[] = await fetchProducts()

    expect(products[0]?.grants).toEqual([
      { type: 'calculator:session', ttlMinutes: 35 },
      { type: 'quotes', quantity: 1, ttlMinutes: 1440 },
      { type: 'catalog:publish', days: 30, ttlMinutes: 10080, publishBeforeDays: 7 },
    ])
  })

  it.each([
    ['id desconocido', { ...validProduct, id: 'otro' }],
    ['precio no parseable', { ...validProduct, price: 'abc' }],
    ['precio cero', { ...validProduct, price: '0' }],
    ['moneda distinta de USD', { ...validProduct, currency: 'EUR' }],
    ['priceCents no entero', { ...validProduct, priceCents: 1.5 }],
    ['grant sin tipo', { ...validProduct, grants: [{ ttlMinutes: 35 }] }],
    ['grant sin ttl', { ...validProduct, grants: [{ type: 'quotes' }] }],
    ['grant con ttl cero', { ...validProduct, grants: [{ type: 'quotes', ttlMinutes: 0 }] }],
    ['grant con expiresAt en lugar de ttl', { ...validProduct, grants: [{ type: 'quotes', expiresAt }] }],
  ])('rechaza una respuesta con %s', async (_name, invalid) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(responseWith([invalid])))

    await expect(fetchProducts()).rejects.toMatchObject({
      code: 'INVALID_RESPONSE',
      status: 502,
    })
  })

  it('rechaza un cuerpo sin lista de productos', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({}), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        }),
      ),
    )

    await expect(fetchProducts()).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  })

  it('renueva la caché después de cinco minutos', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(productsResponse()))
    vi.stubGlobal('fetch', fetchMock)

    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    await fetchProducts()
    vi.setSystemTime(new Date('2026-01-01T00:04:00Z'))
    await fetchProducts()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    vi.setSystemTime(new Date('2026-01-01T00:05:01Z'))
    await fetchProducts()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
