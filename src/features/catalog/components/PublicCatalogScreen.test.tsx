// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PublicCatalogScreen } from './PublicCatalogScreen'

const { fetchPublicCatalog, openExternalLink } = vi.hoisted(() => ({
  fetchPublicCatalog: vi.fn(),
  openExternalLink: vi.fn(async () => {}),
}))

vi.mock('../../../lib/api/catalogs', () => ({ fetchPublicCatalog }))
vi.mock('../../../lib/qvapay/sdk', () => ({ openExternalLink }))

const catalogResponse = {
  schemaVersion: 1,
  slug: 'AAAAAAAAAAAAAAAAAAAAAA',
  publishedAt: '2026-11-20T10:00:00.000Z',
  expiresAt: '2099-02-20T10:00:00.000Z',
  catalog: {
    businessName: 'Taller Sur',
    description: 'Moda artesanal',
    currency: 'CUP',
    contactWhatsapp: '+535551234',
    products: [
      {
        id: 'p1',
        name: 'Camisa artesanal',
        description: 'Hecha a mano',
        price: '1850',
        category: 'Ropa',
      },
    ],
  },
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('PublicCatalogScreen', () => {
  it('anuncia la carga y muestra un esqueleto accesible', () => {
    fetchPublicCatalog.mockImplementationOnce(() => new Promise(() => {}))
    render(<PublicCatalogScreen slug="AAAAAAAAAAAAAAAAAAAAAA" />)

    const status = screen.getByRole('status')
    expect(status.getAttribute('aria-busy')).toBe('true')
    expect(status.textContent).toContain('Cargando catálogo')
  })

  it('explica el enlace no válido en una región de alerta', () => {
    render(<PublicCatalogScreen slug="corto" />)

    expect(screen.getByRole('alert').textContent).toContain('Enlace no válido')
  })

  it('deja un solo CTA global de WhatsApp, en el pie', async () => {
    fetchPublicCatalog.mockResolvedValueOnce(catalogResponse)
    render(<PublicCatalogScreen slug="AAAAAAAAAAAAAAAAAAAAAA" />)
    await screen.findByText('Taller Sur')

    expect(screen.getByRole('button', { name: 'Escríbenos' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Contactar por WhatsApp' })).toBeNull()
  })

  it('conserva el CTA individual y nombra el producto al contactar', async () => {
    const user = userEvent.setup()
    fetchPublicCatalog.mockResolvedValueOnce(catalogResponse)
    render(<PublicCatalogScreen slug="AAAAAAAAAAAAAAAAAAAAAA" />)

    await user.click(await screen.findByRole('button', { name: 'Consultar este producto' }))
    expect(openExternalLink).toHaveBeenCalledWith(expect.stringContaining('Camisa%20artesanal'))
  })

  it('abre la mini-app de QvaTools desde el crédito del pie', async () => {
    const user = userEvent.setup()
    fetchPublicCatalog.mockResolvedValueOnce(catalogResponse)
    render(<PublicCatalogScreen slug="AAAAAAAAAAAAAAAAAAAAAA" />)

    const link = await screen.findByRole('link', { name: 'QvaTools' })
    expect(link.getAttribute('href')).toBe('https://www.qvapay.com/apps/qvatools')
    await user.click(link)
    expect(openExternalLink).toHaveBeenCalledWith('https://www.qvapay.com/apps/qvatools')
  })

  it('muestra un error si no se puede abrir el enlace del pie', async () => {
    const user = userEvent.setup()
    fetchPublicCatalog.mockResolvedValueOnce(catalogResponse)
    openExternalLink.mockRejectedValueOnce(new Error('blocked'))
    render(<PublicCatalogScreen slug="AAAAAAAAAAAAAAAAAAAAAA" />)

    const link = await screen.findByRole('link', { name: 'QvaTools' })
    await user.click(link)

    expect((await screen.findByRole('alert')).textContent).toContain(
      'No pudimos abrir el enlace. Intenta de nuevo.',
    )
  })
})
