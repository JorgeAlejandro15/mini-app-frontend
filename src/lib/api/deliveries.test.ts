import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './client'
import { uploadDelivery } from './deliveries'

const RECEIPT = {
  id: 'a'.repeat(22),
  token: 'b'.repeat(43),
  expiresAt: '2026-12-01T12:10:00.000Z',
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

describe('uploadDelivery', () => {
  it('envía el ciphertext binario y devuelve el recibo validado', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(RECEIPT))
    vi.stubGlobal('fetch', fetchMock)
    const ciphertext = new Uint8Array([1, 2, 3, 255])

    await expect(uploadDelivery(ciphertext)).resolves.toEqual(RECEIPT)

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/deliveries')
    expect(init.method).toBe('POST')
    expect(new Headers(init.headers).get('content-type')).toBe('application/octet-stream')
    expect(new Uint8Array(init.body as ArrayBuffer)).toEqual(ciphertext)
  })

  it('rechaza una respuesta con un recibo incompleto', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ id: 'corto' })))

    await expect(uploadDelivery(new Uint8Array([1]))).rejects.toMatchObject({
      name: 'ApiError',
      code: 'INVALID_RESPONSE',
    })
  })

  it('propaga el error del backend con su código y reintento', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            statusCode: 503,
            code: 'STORAGE_CAPACITY_EXCEEDED',
            message: 'No hay espacio temporal.',
            retryAfterSeconds: 600,
          },
          503,
        ),
      ),
    )

    const promise = uploadDelivery(new Uint8Array([1]))
    await expect(promise).rejects.toBeInstanceOf(ApiError)
    await expect(promise).rejects.toMatchObject({
      code: 'STORAGE_CAPACITY_EXCEEDED',
      retryAfterSeconds: 600,
    })
  })
})
