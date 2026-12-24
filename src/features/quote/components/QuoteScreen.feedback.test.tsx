// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../../lib/api/types'
import { createEmptyQuote } from '../constants'
import { clearQuoteDraft, setQuoteDraft } from '../lib/quoteDraft'
import { QuoteScreen } from './QuoteScreen'

const mocks = vi.hoisted(() => ({
  fetchProducts: vi.fn(),
  clearProductsCache: vi.fn(),
  useQuoteEntitlement: vi.fn(),
  openWhatsApp: vi.fn(),
  consumeQuoteGrant: vi.fn(),
  removePermission: vi.fn(),
  generateQuotePdf: vi.fn(),
  deliverBytes: vi.fn(),
}))

vi.mock('../../../lib/api/products', () => ({
  fetchProducts: mocks.fetchProducts,
  clearProductsCache: mocks.clearProductsCache,
}))
vi.mock('../../../lib/permissions/quote', () => ({
  useQuoteEntitlement: mocks.useQuoteEntitlement,
}))
vi.mock('../lib/share', () => ({ openWhatsApp: mocks.openWhatsApp }))
vi.mock('../../../lib/permissions/store', () => ({
  consumeQuoteGrant: mocks.consumeQuoteGrant,
  removePermission: mocks.removePermission,
}))
vi.mock('../../../lib/pdf/quote', () => ({ generateQuotePdf: mocks.generateQuotePdf }))
vi.mock('../../../lib/delivery/deliver', () => ({ deliverBytes: mocks.deliverBytes }))

const product = (id: 'quote' | 'quote-pack-5', price: string): Product => ({
  id,
  name: id,
  description: '',
  priceCents: 15,
  price,
  currency: 'USD',
  grants: [],
})

beforeEach(() => {
  vi.resetAllMocks()
  mocks.fetchProducts.mockResolvedValue([product('quote', '0.15'), product('quote-pack-5', '0.49')])
  mocks.useQuoteEntitlement.mockReturnValue({ status: 'locked', remaining: 0 })
  mocks.consumeQuoteGrant.mockResolvedValue({ consumed: false })
  mocks.generateQuotePdf.mockResolvedValue(new Uint8Array())
  mocks.deliverBytes.mockResolvedValue('downloaded')
})

afterEach(() => {
  cleanup()
  clearQuoteDraft()
})

describe('QuoteScreen: estado y recuperación', () => {
  it('muestra el total en vivo en una barra con gutter propio', () => {
    const { container } = render(<QuoteScreen />)

    const bar = container.querySelector('div.backdrop-blur-sm')
    expect(bar?.className).not.toContain('-mx-4')
    expect(bar?.className).toContain('app-gutter')
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain('0')
  })

  it('explica por qué espera al servidor mientras comprueba el pago', () => {
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'checking', remaining: 0 })
    render(<QuoteScreen />)

    expect(screen.getByText('Estamos verificando tu pago con el servidor.')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Comprobando acceso…' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('ofrece revisar los datos en vez de deshabilitarse sin motivo', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    const review = screen.getByRole('button', { name: /Revisar datos/ })
    expect((review as HTMLButtonElement).disabled).toBe(false)

    await user.click(review)
    expect(screen.getByText('Escribe el nombre del negocio.')).toBeTruthy()
  })

  it('permite reintentar cuando el servidor no devuelve precios', async () => {
    const user = userEvent.setup()
    mocks.fetchProducts.mockRejectedValueOnce(new Error('offline'))
    render(<QuoteScreen />)

    expect(await screen.findByText(/No pudimos conectar con el servidor/)).toBeTruthy()
    expect(screen.queryByText(/0,15 USD por cotización/)).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Reintentar precio' }))
    expect(mocks.fetchProducts).toHaveBeenCalledTimes(2)
    expect(mocks.clearProductsCache).toHaveBeenCalled()
  })

  it('distingue un fallo de conexión y deja un solo reintento', async () => {
    const user = userEvent.setup()
    mocks.fetchProducts.mockRejectedValue(new Error('offline'))
    render(<QuoteScreen />)

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('No pudimos conectar con el servidor')
    expect(screen.getByRole('alert').textContent).toContain('Tu trabajo sigue aquí')
    expect(screen.getAllByRole('button', { name: 'Reintentar precio' })).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Reintentar precio' }))
    expect(mocks.fetchProducts).toHaveBeenCalledTimes(2)
  })

  it('distingue un producto de cotización ausente y no duplica el reintento', async () => {
    mocks.fetchProducts.mockResolvedValue([product('quote-pack-5', '0.49')])
    render(<QuoteScreen />)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('El precio de la cotización no está disponible')

    const user = userEvent.setup()
    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')

    expect(screen.getAllByRole('button', { name: 'Reintentar precio' })).toHaveLength(1)
  })

  it('avisa antes de cerrar una cotización con datos', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    const event = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(event)

    expect(event.defaultPrevented).toBe(true)
  })

  it('avisa de las líneas que se omiten al compartir', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Añadir producto' }))

    expect(screen.getByText(/Se omitirá 1 línea incompleta/)).toBeTruthy()
  })

  it('pasa al siguiente campo visible con Enter', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    const business = screen.getByLabelText('Nombre del negocio')
    business.focus()
    await user.type(business, '{Enter}')

    expect(document.activeElement).toBe(screen.getByLabelText('Descripción'))
  })

  it('no bloquea una descarga pagada cuando falla el catálogo', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.fetchProducts.mockRejectedValue(new Error('offline'))
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')

    expect(screen.getByRole('button', { name: 'Descargar PDF (3)' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cómo funciona la descarga' })).toBeTruthy()
  })

  it('evita descargas concurrentes mientras espera al servidor', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockReturnValue(new Promise(() => {}))
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    const download = screen.getByRole('button', { name: 'Descargar PDF (3)' })

    await user.click(download)
    expect((download as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.consumeQuoteGrant).toHaveBeenCalledTimes(1)
  })

  it('comunica que el PDF se está generando y bloquea nuevos toques', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockReturnValue(new Promise(() => {}))
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    const busy = screen.getByRole('button', { name: 'Generando PDF…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect(busy.hasAttribute('disabled')).toBe(true)
    expect(screen.queryByText(/Pago confirmado/)).toBeNull()
  })

  it('no muestra «pago confirmado» cuando falla el descuento de la descarga', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockResolvedValue({ consumed: false })
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    expect(await screen.findByText(/No pudimos descontar la descarga/)).toBeTruthy()
    expect(screen.queryByText(/Pago confirmado/)).toBeNull()
  })

  it('confirma que el PDF se descargó', async () => {
    const user = userEvent.setup()
    const createObjectURL = vi.fn(() => 'blob:pdf')
    const revokeObjectURL = vi.fn()
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockResolvedValue({ consumed: true, remaining: 2 })
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    expect(await screen.findByText('PDF descargado.')).toBeTruthy()
    click.mockRestore()
    vi.unstubAllGlobals()
  })

  it('avisa cuando el PDF se abre en el navegador del sistema', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockResolvedValue({ consumed: true, remaining: 2 })
    mocks.deliverBytes.mockResolvedValue('opened')
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    expect(await screen.findByText('Abrimos tu PDF en el navegador.')).toBeTruthy()
    expect(screen.queryByText('PDF descargado.')).toBeNull()
  })

  it('no confirma la descarga si la entrega falla', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockResolvedValue({ consumed: true, remaining: 2 })
    mocks.deliverBytes.mockRejectedValue(new Error('sin red'))
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    expect(
      await screen.findByText('No pudimos entregar el archivo. Inténtalo de nuevo.'),
    ).toBeTruthy()
    expect(screen.queryByText('PDF descargado.')).toBeNull()
  })

  it('explica por qué no se puede compartir cuando no hay líneas válidas', () => {
    render(<QuoteScreen />)

    expect(screen.getByText(/No se puede compartir/)).toBeTruthy()
    expect(screen.queryByText(/Se omitir/)).toBeNull()
  })

  it('avisa que la tasa se limpió al cambiar de moneda', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.selectOptions(screen.getByLabelText('Moneda'), 'USD')
    expect(screen.getByText(/La tasa se limpió/)).toBeTruthy()

    await user.type(screen.getByLabelText('1 USD equivale a'), '25')
    expect(screen.queryByText(/La tasa se limpió/)).toBeNull()
  })

  it('mantiene el Deshacer con un objetivo de 48 px', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Añadir producto' }))
    await user.click(screen.getByRole('button', { name: 'Eliminar producto 2' }))

    expect(screen.getByRole('button', { name: 'Deshacer' }).className).toContain('min-h-12')
  })

  it('enfoca el producto nuevo al completar desde el estado vacío', async () => {
    const user = userEvent.setup()
    setQuoteDraft({
      ...createEmptyQuote(),
      seller: { ...createEmptyQuote().seller, businessName: 'Taller Sur' },
      items: [],
    })
    render(<QuoteScreen />)

    await user.click(screen.getByRole('button', { name: 'Completar producto' }))

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByLabelText('Descripción'))
    })
  })

  it('envía el flag del equivalente al compartir por WhatsApp', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(
      screen.getByRole('checkbox', { name: 'Incluir equivalente en USD al compartir' }),
    )
    await user.click(screen.getByRole('button', { name: 'Compartir resumen' }))

    expect(mocks.openWhatsApp).toHaveBeenCalledWith(expect.anything(), expect.anything(), {
      includeUsd: true,
    })
  })

  it('explica el bloqueo con un texto que depende del permiso', async () => {
    const user = userEvent.setup()
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Cómo desbloquear la descarga' }))

    expect(screen.getByRole('tooltip').textContent).toContain('QvaPay')
  })

  it('elimina el permiso en el store ante un error definitivo al consumir', async () => {
    const user = userEvent.setup()
    mocks.useQuoteEntitlement.mockReturnValue({ status: 'granted', remaining: 3, orderId: 'o1' })
    mocks.consumeQuoteGrant.mockRejectedValueOnce({
      code: 'PERMISSION_ALREADY_USED',
      message: 'Permiso ya utilizado.',
    })
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (3)' }))

    expect(await screen.findByText('Permiso ya utilizado.')).toBeTruthy()
    expect(mocks.removePermission).toHaveBeenCalledWith('o1')
  })

  it('muestra una copia de privacidad que no promete que todo queda en el dispositivo', () => {
    render(<QuoteScreen />)

    expect(
      screen.getByText(
        'La cotización se genera en tu dispositivo. Tus datos de clientes y productos no se envían al servidor.',
      ),
    ).toBeTruthy()
    expect(screen.queryByText(/Todo queda en este dispositivo/)).toBeNull()
  })
})
