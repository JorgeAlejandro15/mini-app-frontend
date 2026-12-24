import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './client'
import { consumeGrant, createPayment, validatePermission, verifyPayment } from './payments'

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createPayment', () => {
  it('envía solo productId y la clave de idempotencia', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ orderId: 'o1', transactionUuid: 't1', amount: '0.15' }, 201),
    )
    vi.stubGlobal('fetch', fetchMock)

    await createPayment('quote', 'idem-1')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/payments/create')
    expect(JSON.parse(init.body as string)).toEqual({ productId: 'quote' })
    expect(new Headers(init.headers).get('Idempotency-Key')).toBe('idem-1')
    expect(JSON.parse(init.body as string)).not.toHaveProperty('amount')
  })
})

describe('verifyPayment', () => {
  it('envía orderId y transactionUuid', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ orderId: 'o1', productId: 'quote', status: 'paid', permission: 'jwt' }, 201),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await verifyPayment('o1', 't1')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/payments/verify')
    expect(JSON.parse(init.body as string)).toEqual({ orderId: 'o1', transactionUuid: 't1' })
    expect(result.permission).toBe('jwt')
  })
})

describe('consumeGrant', () => {
  it('envía el permiso, el tipo de grant y un requestId', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        orderId: 'o1',
        productId: 'quote',
        grantType: 'quotes',
        consumed: true,
        remaining: 2,
        expiresAt: '2026-11-26T00:00:00.000Z',
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await consumeGrant('jwt', 'quotes', 'req-1')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/payments/consume')
    expect(JSON.parse(init.body as string)).toEqual({
      permission: 'jwt',
      grantType: 'quotes',
      requestId: 'req-1',
    })
    expect(result).toMatchObject({ consumed: true, remaining: 2 })
  })

  it('propaga un 409 GRANT_EXHAUSTED', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ code: 'GRANT_EXHAUSTED', message: 'Agotado.' }, 409),
      ),
    )

    await expect(consumeGrant('jwt', 'quotes', 'req-1')).rejects.toMatchObject({
      code: 'GRANT_EXHAUSTED',
    })
  })
})

describe('validatePermission', () => {
  it('valida el token en el backend y devuelve los grants verificados', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        orderId: 'o1',
        productId: 'quote',
        permissionExpiresAt: '2026-11-26T00:00:00.000Z',
        grants: [{ type: 'quotes', expiresAt: '2026-11-26T00:00:00.000Z', quantity: 1 }],
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const result = await validatePermission('jwt-inyectado')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toBe('http://localhost:3000/api/payments/permission')
    expect(JSON.parse(init.body as string)).toEqual({ permission: 'jwt-inyectado' })
    expect(result.grants[0].type).toBe('quotes')
  })

  it('propaga un 401 como ApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ code: 'PERMISSION_INVALID', message: 'No válido.' }, 401),
      ),
    )

    await expect(validatePermission('malo')).rejects.toBeInstanceOf(ApiError)
  })
})

describe('señales de aborto', () => {
  it('reenvía la señal de aborto en create y verify', async () => {
    const controller = new AbortController()
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ orderId: 'o-1', transactionUuid: 't-1', status: 'paid', permission: 'jwt' }, 201),
    )
    vi.stubGlobal('fetch', fetchMock)

    await createPayment('quote', 'idem-1', controller.signal)
    await verifyPayment('o-1', 't-1', controller.signal)

    expect(fetchMock.mock.calls[0][1].signal).toBe(controller.signal)
    expect(fetchMock.mock.calls[1][1].signal).toBe(controller.signal)
  })
})
