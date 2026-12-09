import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError, apiRequest } from './client'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiRequest', () => {
  it('prefija la base de la API y devuelve el JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    const result = await apiRequest<{ ok: boolean }>('/health')

    expect(result).toEqual({ ok: true })
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:3000/api/health')
  })

  it('lanza ApiError con el código del backend y retryAfterSeconds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          statusCode: 409,
          code: 'PAYMENT_PENDING',
          message: 'El pago aún no se ha confirmado.',
          retryAfterSeconds: 5,
        },
        409,
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/payments/verify')).rejects.toMatchObject({
      name: 'ApiError',
      code: 'PAYMENT_PENDING',
      status: 409,
      message: 'El pago aún no se ha confirmado.',
      retryAfterSeconds: 5,
    })
  })

  it('usa el header Retry-After cuando el cuerpo no lo trae', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ code: 'RATE_LIMITED', message: 'Espera.' }), {
        status: 429,
        headers: { 'retry-after': '12' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await expect(apiRequest('/payments/create')).rejects.toMatchObject({
      code: 'RATE_LIMITED',
      retryAfterSeconds: 12,
    })
  })

  it('lanza ApiError de red si fetch rechaza', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))

    await expect(apiRequest('/products')).rejects.toBeInstanceOf(ApiError)
    await expect(apiRequest('/products')).rejects.toMatchObject({ code: 'NETWORK' })
  })
})
