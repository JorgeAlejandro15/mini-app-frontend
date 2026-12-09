// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { encryptBytes } from './crypto'
import { deliverBytes, deliverText } from './deliver'
import {
  MAX_DELIVERY_BYTES,
  MAX_DELIVERY_PLAINTEXT_BYTES,
} from './contracts'
import { uploadDelivery } from '../api/deliveries'
import { downloadBytes } from '../download'

vi.mock('./crypto', () => ({
  encryptBytes: vi.fn(),
}))

vi.mock('../api/deliveries', () => ({
  uploadDelivery: vi.fn(),
}))

vi.mock('../download', () => ({
  downloadBytes: vi.fn(),
  downloadText: vi.fn(),
}))

const RECEIPT = {
  id: 'a'.repeat(22),
  token: 'b'.repeat(43),
  expiresAt: '2026-12-01T12:10:00.000Z',
}

const CIPHERTEXT = new Uint8Array([9, 9, 9, 9])
const PLAIN = new Uint8Array([1, 2, 3])

function installSdk(openLink: (url: string) => Promise<null> = () => Promise.resolve(null)): void {
  window.QvaPay = {
    version: '3.8.0',
    launchParams: { slug: 'qvatools', language: 'es' },
    theme: null,
    ready: () => Promise.resolve(null),
    close: () => Promise.resolve(null),
    getTheme: () => Promise.resolve({ mode: 'light', colors: { bg: '#fff', surface: '#fff', text: '#000', primary: '#00f' } }),
    on: () => {},
    off: () => {},
    payments: { payInvoice: () => Promise.resolve({ status: 'paid', transaction_uuid: 'x' }) },
    openLink,
    share: () => Promise.resolve(null),
  } as Window['QvaPay']
}

beforeEach(() => {
  vi.stubEnv('VITE_VIEWER_URL', 'https://tools.example/viewer.html')
  vi.mocked(encryptBytes).mockResolvedValue({
    ciphertext: CIPHERTEXT,
    key: 'k'.repeat(43),
    iv: 'i'.repeat(16),
  })
  vi.mocked(uploadDelivery).mockResolvedValue(RECEIPT)
})

afterEach(() => {
  delete window.QvaPay
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

describe('deliverBytes fuera de QvaPay', () => {
  it('descarga directa con blob y no sube nada', async () => {
    await expect(deliverBytes(PLAIN, 'reporte.pdf', 'application/pdf')).resolves.toBe('downloaded')

    expect(downloadBytes).toHaveBeenCalledWith(PLAIN, 'reporte.pdf', 'application/pdf')
    expect(uploadDelivery).not.toHaveBeenCalled()
  })
})

describe('deliverBytes dentro de QvaPay', () => {
  it('cifra, sube y abre el visor en el navegador del sistema', async () => {
    const openLink = vi.fn().mockResolvedValue(null)
    installSdk(openLink)

    await expect(deliverBytes(PLAIN, 'reporte.pdf', 'application/pdf')).resolves.toBe('opened')

    expect(encryptBytes).toHaveBeenCalledWith(PLAIN, { name: 'reporte.pdf', type: 'application/pdf' })
    expect(uploadDelivery).toHaveBeenCalledWith(CIPHERTEXT)
    expect(openLink).toHaveBeenCalledTimes(1)
    const url = openLink.mock.calls[0][0] as string
    expect(url.startsWith('https://tools.example/viewer.html#')).toBe(true)
    expect(url).toContain(`i=${RECEIPT.id}`)
    expect(url).toContain('k=' + 'k'.repeat(43))
    expect(url.length).toBeLessThanOrEqual(2048)
  })

  it('no muestra éxito si openLink rechaza', async () => {
    installSdk(() => Promise.reject(new Error('sin soporte')))

    await expect(deliverBytes(PLAIN, 'reporte.pdf', 'application/pdf')).rejects.toThrow(
      'sin soporte',
    )
  })

  it('falla antes de subir si el ciphertext superaría el body limit de 5 MiB', async () => {
    installSdk()

    expect(MAX_DELIVERY_PLAINTEXT_BYTES).toBeLessThan(MAX_DELIVERY_BYTES)
    await expect(
      deliverBytes(
        new Uint8Array(MAX_DELIVERY_PLAINTEXT_BYTES + 1),
        'grande.pdf',
        'application/pdf',
      ),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' })
    expect(uploadDelivery).not.toHaveBeenCalled()
  })

  it('acepta el plaintext máximo que cabe con el tag GCM', async () => {
    installSdk()

    await expect(
      deliverBytes(
        new Uint8Array(MAX_DELIVERY_PLAINTEXT_BYTES),
        'limite.pdf',
        'application/pdf',
      ),
    ).resolves.toBe('opened')
    expect(uploadDelivery).toHaveBeenCalledTimes(1)
  })

  it('falla si el enlace del visor supera 2048 caracteres', async () => {
    installSdk()
    vi.stubEnv('VITE_VIEWER_URL', `https://tools.example/${'x'.repeat(2100)}`)

    await expect(deliverBytes(PLAIN, 'reporte.pdf', 'application/pdf')).rejects.toMatchObject({
      code: 'LINK_TOO_LONG',
    })
  })

  it('falla si el SDK no expone openLink', async () => {
    installSdk()
    delete (window.QvaPay as { openLink?: unknown }).openLink

    await expect(deliverBytes(PLAIN, 'reporte.pdf', 'application/pdf')).rejects.toMatchObject({
      code: 'OPEN_LINK_UNAVAILABLE',
    })
  })

  it('convierte texto a bytes y usa el mismo flujo', async () => {
    installSdk()

    await expect(deliverText('{"a":1}', 'respaldo.json', 'application/json')).resolves.toBe(
      'opened',
    )
    expect(encryptBytes).toHaveBeenCalledWith(new TextEncoder().encode('{"a":1}'), {
      name: 'respaldo.json',
      type: 'application/json',
    })
  })
})
