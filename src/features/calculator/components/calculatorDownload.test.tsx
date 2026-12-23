// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CalculatorScreen } from './CalculatorScreen'

const mocks = vi.hoisted(() => ({
  generateCalculatorPdf: vi.fn(),
  deliverBytes: vi.fn(),
  useCalculatorEntitlement: vi.fn(),
  currentCalculatorEntitlement: vi.fn(),
  usePriceCatalog: vi.fn(),
  useSessionCountdown: vi.fn(),
}))

vi.mock('../../../lib/pdf/calculator', () => ({
  generateCalculatorPdf: mocks.generateCalculatorPdf,
}))

vi.mock('../../../lib/delivery/deliver', () => ({
  deliverBytes: mocks.deliverBytes,
}))

vi.mock('../../../lib/permissions/calculator', () => ({
  useCalculatorEntitlement: mocks.useCalculatorEntitlement,
  currentCalculatorEntitlement: mocks.currentCalculatorEntitlement,
}))

vi.mock('../lib/usePriceCatalog', () => ({
  usePriceCatalog: mocks.usePriceCatalog,
}))

vi.mock('../lib/useSessionCountdown', () => ({
  useSessionCountdown: mocks.useSessionCountdown,
}))

vi.mock('../../../components/payments/PurchaseSheet', () => ({
  PurchaseSheet: () => null,
}))

describe('CalculatorScreen — bloqueo temporal de la descarga', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:pdf'),
      revokeObjectURL: vi.fn(),
    })
    mocks.generateCalculatorPdf.mockReturnValue(new Promise(() => {}))
    mocks.deliverBytes.mockResolvedValue('downloaded')
    mocks.useCalculatorEntitlement.mockReturnValue({
      status: 'granted',
      expired: false,
      expiresAt: '2099-01-01T00:00:00.000Z',
      remainingMs: 30 * 60 * 1000,
    })
    mocks.currentCalculatorEntitlement.mockReturnValue({
      status: 'granted',
      expired: false,
      expiresAt: '2099-01-01T00:00:00.000Z',
    })
    mocks.usePriceCatalog.mockReturnValue({
      product: undefined,
      price: '0,19 USD',
      status: 'ready',
      error: null,
      retry: vi.fn(),
    })
    mocks.useSessionCountdown.mockReturnValue({
      remainingMs: 30 * 60 * 1000,
      remainingMinutes: 30,
      expired: false,
      warning: null,
    })
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('no anuncia una sesión terminada antes de comprar', () => {
    mocks.useCalculatorEntitlement.mockReturnValue({
      status: 'locked',
      expired: false,
      expiresAt: undefined,
    })
    mocks.useSessionCountdown.mockReturnValue({
      remainingMs: 0,
      remainingMinutes: 0,
      expired: false,
      warning: null,
    })
    render(<CalculatorScreen />)

    expect(screen.queryByText(/La sesión terminó/)).toBeNull()
    expect(screen.getByText('30 min por sesión')).toBeTruthy()
  })

  it('muestra el aviso y el contador con el mismo tiempo', () => {
    mocks.useSessionCountdown.mockReturnValue({
      remainingMs: 4 * 60_000 + 30_000,
      remainingMinutes: 5,
      expired: false,
      warning: 'five',
    })
    render(<CalculatorScreen />)

    expect(screen.getByText('Quedan 5 min. Descarga tu informe PDF.')).toBeTruthy()
    expect(screen.getByText('Quedan 5 min')).toBeTruthy()
    expect(screen.getByText('Quedan 5 min. Descarga tu informe PDF.').getAttribute('role')).toBe('status')
  })

  it('bloquea el informe PDF mientras se genera y evita una segunda descarga', async () => {
    const user = userEvent.setup()
    render(<CalculatorScreen />)

    await user.type(screen.getByLabelText('Nombre'), 'Camisa')
    await user.type(screen.getByLabelText('Coste de adquisición'), '10.00')

    const download = screen.getByRole('button', { name: 'Descargar informe PDF' })
    await user.click(download)

    const busy = screen.getByRole('button', { name: 'Generando PDF…' })
    expect(busy.getAttribute('aria-busy')).toBe('true')
    expect((busy as HTMLButtonElement).disabled).toBe(true)
    expect(mocks.generateCalculatorPdf).toHaveBeenCalledTimes(1)
  })

  it('marca el informe y avisa cuando se abre en el navegador', async () => {
    const user = userEvent.setup()
    const bytes = new Uint8Array([1, 2, 3])
    mocks.generateCalculatorPdf.mockResolvedValue(bytes)
    mocks.deliverBytes.mockResolvedValue('opened')
    render(<CalculatorScreen />)

    await user.type(screen.getByLabelText('Nombre'), 'Camisa')
    await user.type(screen.getByLabelText('Coste de adquisición'), '10.00')
    await user.click(screen.getByRole('button', { name: 'Descargar informe PDF' }))

    expect(
      await screen.findByText('Informe de Comercio listo en tu navegador.'),
    ).toBeTruthy()
    expect(mocks.deliverBytes).toHaveBeenCalledWith(
      bytes,
      'informe-comercio-qvatools.pdf',
      'application/pdf',
    )
    expect(
      await screen.findByRole('tab', { name: 'Comercio, informe descargado' }),
    ).toBeTruthy()
  })

  it('no marca el informe ni muestra éxito si la entrega falla', async () => {
    const user = userEvent.setup()
    mocks.generateCalculatorPdf.mockResolvedValue(new Uint8Array([1, 2, 3]))
    mocks.deliverBytes.mockRejectedValue(new Error('sin red'))
    render(<CalculatorScreen />)

    await user.type(screen.getByLabelText('Nombre'), 'Camisa')
    await user.type(screen.getByLabelText('Coste de adquisición'), '10.00')
    await user.click(screen.getByRole('button', { name: 'Descargar informe PDF' }))

    expect(
      await screen.findByText('No pudimos entregar el archivo. Inténtalo de nuevo.'),
    ).toBeTruthy()
    expect(
      screen.queryByRole('tab', { name: 'Comercio, informe descargado' }),
    ).toBeNull()
  })

  it('limpia la tasa al cambiar a una moneda distinta de CUP y USD', async () => {
    const user = userEvent.setup()
    render(<CalculatorScreen />)

    await user.click(screen.getByText('Moneda y tasa'))
    await user.selectOptions(screen.getByLabelText('Moneda'), 'EUR')

    expect((screen.getByLabelText('Tasa de conversión') as HTMLInputElement).value).toBe('')
  })

  it('no entrega el PDF si el permiso deja de estar concedido durante la generación', async () => {
    const user = userEvent.setup()
    mocks.generateCalculatorPdf.mockResolvedValue(new Uint8Array([1, 2, 3]))
    mocks.currentCalculatorEntitlement.mockReturnValue({
      status: 'locked',
      expired: true,
    })
    render(<CalculatorScreen />)

    await user.type(screen.getByLabelText('Nombre'), 'Camisa')
    await user.type(screen.getByLabelText('Coste de adquisición'), '10.00')
    await user.click(screen.getByRole('button', { name: 'Descargar informe PDF' }))

    expect(
      await screen.findByText(
        'La sesión terminó. Tus datos siguen aquí. Reactiva la descarga por 0,19 USD.',
      ),
    ).toBeTruthy()
    expect(mocks.deliverBytes).not.toHaveBeenCalled()
    expect(
      screen.queryByRole('tab', { name: 'Comercio, informe descargado' }),
    ).toBeNull()
  })
})
