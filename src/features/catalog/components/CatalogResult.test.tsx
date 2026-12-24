// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CatalogResult } from './CatalogResult'
import type { PublishedCatalogSnapshot } from '../types'

const mocks = vi.hoisted(() => ({
  generateQrPng: vi.fn(),
  generateQrSvg: vi.fn(),
  generateCatalogPdf: vi.fn(),
  deliverBytes: vi.fn(),
  deliverText: vi.fn(),
  openExternalLink: vi.fn(),
}))

vi.mock('../../../lib/qr/generate', () => ({
  generateQrPng: mocks.generateQrPng,
  generateQrSvg: mocks.generateQrSvg,
}))

vi.mock('../../../lib/pdf/catalog', () => ({
  generateCatalogPdf: mocks.generateCatalogPdf,
}))

vi.mock('../../../lib/delivery/deliver', () => ({
  deliverBytes: mocks.deliverBytes,
  deliverText: mocks.deliverText,
}))

vi.mock('../../../lib/qvapay/sdk', () => ({
  openExternalLink: mocks.openExternalLink,
}))

function snapshot(): PublishedCatalogSnapshot {
  return {
    slug: 'taller-sur',
    publicUrl: 'https://example.com/catalogo/taller-sur',
    expiresAt: '2099-01-01T00:00:00.000Z',
    catalog: {
      businessName: 'Taller Sur',
      description: 'Camisas',
      currency: 'USD',
      contactWhatsapp: '55512345',
      products: [
        {
          id: 'p1',
          name: 'Camisa',
          description: 'Manga larga',
          price: '10.00',
          category: 'Ropa',
        },
      ],
    },
  }
}

function renderResult() {
  return render(<CatalogResult snapshot={snapshot()} onCreateAnother={vi.fn()} />)
}

describe('CatalogResult — bloqueo temporal de descargas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:qr'),
      revokeObjectURL: vi.fn(),
    })
    mocks.generateQrPng.mockResolvedValue(new Uint8Array([1, 2, 3]))
    mocks.generateQrSvg.mockResolvedValue('<svg />')
    mocks.generateCatalogPdf.mockResolvedValue(new Uint8Array([4, 5, 6]))
    mocks.deliverBytes.mockResolvedValue('downloaded')
    mocks.deliverText.mockResolvedValue('downloaded')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('bloquea el PDF mientras se genera y evita una segunda descarga', async () => {
    const user = userEvent.setup()
    mocks.generateCatalogPdf.mockReturnValue(new Promise(() => {}))
    renderResult()
    await screen.findByAltText('Código QR del catálogo')

    const pdf = screen.getByRole('button', { name: 'Descargar PDF' })
    await user.click(pdf)
    fireEvent.click(pdf)

    const busy = screen.getByRole('button', { name: 'Generando PDF…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.generateCatalogPdf).toHaveBeenCalledTimes(1)
  })

  it('reactiva el PDF y muestra el error si falla la generación', async () => {
    const user = userEvent.setup()
    mocks.generateCatalogPdf.mockRejectedValue(new Error('boom'))
    renderResult()
    await screen.findByAltText('Código QR del catálogo')

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))

    expect(await screen.findByText(/No pudimos generar el PDF/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Descargar PDF' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('bloquea el QR SVG mientras se genera', async () => {
    const user = userEvent.setup()
    mocks.generateQrSvg.mockReturnValue(new Promise(() => {}))
    renderResult()
    await screen.findByAltText('Código QR del catálogo')

    const svg = screen.getByRole('button', { name: 'QR SVG' })
    await user.click(svg)
    fireEvent.click(svg)

    const busy = screen.getByRole('button', { name: 'Generando QR…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.generateQrSvg).toHaveBeenCalledTimes(1)
  })

  it('permite descargar el QR mientras se genera el PDF', async () => {
    const user = userEvent.setup()
    mocks.generateCatalogPdf.mockReturnValue(new Promise(() => {}))
    mocks.generateQrSvg.mockResolvedValue('<svg />')
    renderResult()
    await screen.findByAltText('Código QR del catálogo')

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))
    const svg = screen.getByRole('button', { name: 'QR SVG' })
    expect((svg as HTMLButtonElement).disabled).toBe(false)
    await user.click(svg)
    expect(mocks.generateQrSvg).toHaveBeenCalledTimes(1)
  })

  it('mantiene QR PNG desactivado hasta que existe el QR y lo descarga una vez', async () => {
    const user = userEvent.setup()
    renderResult()

    const png = screen.getByRole('button', { name: 'QR PNG' })
    expect((png as HTMLButtonElement).disabled).toBe(true)
    await screen.findByAltText('Código QR del catálogo')
    expect((png as HTMLButtonElement).disabled).toBe(false)

    await user.click(png)
    expect(mocks.deliverBytes).toHaveBeenCalledWith(
      new Uint8Array([1, 2, 3]),
      'catalogo-taller-sur-qr.png',
      'image/png',
    )
  })

  it('entrega el PDF, el SVG y el JSON por el mismo flujo', async () => {
    const user = userEvent.setup()
    renderResult()
    await screen.findByAltText('Código QR del catálogo')

    await user.click(screen.getByRole('button', { name: 'Descargar PDF' }))
    expect(mocks.deliverBytes).toHaveBeenCalledWith(
      new Uint8Array([4, 5, 6]),
      'catalogo-taller-sur.pdf',
      'application/pdf',
    )

    await user.click(screen.getByRole('button', { name: 'QR SVG' }))
    expect(mocks.deliverText).toHaveBeenCalledWith(
      '<svg />',
      'catalogo-taller-sur-qr.svg',
      'image/svg+xml',
    )

    await user.click(screen.getByRole('button', { name: 'Guardar JSON' }))
    expect(mocks.deliverText).toHaveBeenCalledWith(
      expect.any(String),
      'catalogo-taller-sur.json',
      'application/json',
    )
  })

  it('muestra un error si no se puede abrir WhatsApp', async () => {
    const user = userEvent.setup()
    mocks.openExternalLink.mockRejectedValueOnce(new Error('blocked'))
    renderResult()

    await user.click(screen.getByRole('button', { name: 'Compartir por WhatsApp' }))

    expect((await screen.findByRole('alert')).textContent).toContain(
      'No pudimos abrir WhatsApp. Intenta de nuevo.',
    )
  })
})
