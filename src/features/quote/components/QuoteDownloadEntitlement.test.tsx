// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../../lib/api/types'
import {
  configurePermissionStorage,
  getPermissionsSnapshot,
  resetPermissionStore,
  storeValidatedPermission,
} from '../../../lib/permissions/store'
import { memoryPermissionStorage } from '../../../lib/permissions/storage'
import { clearQuoteDraft } from '../lib/quoteDraft'
import { QuoteScreen } from './QuoteScreen'

const mocks = vi.hoisted(() => ({
  fetchProducts: vi.fn(),
  clearProductsCache: vi.fn(),
  consumeGrant: vi.fn(),
  generateQuotePdf: vi.fn(),
  deliverBytes: vi.fn(),
}))

vi.mock('../../../lib/api/products', () => ({
  fetchProducts: mocks.fetchProducts,
  clearProductsCache: mocks.clearProductsCache,
}))

vi.mock('../../../lib/api/payments', () => ({
  consumeGrant: mocks.consumeGrant,
}))

vi.mock('../../../lib/delivery/deliver', () => ({
  deliverBytes: mocks.deliverBytes,
}))

vi.mock('../../../lib/pdf/quote', () => ({
  generateQuotePdf: mocks.generateQuotePdf,
}))

vi.mock('../../../components/payments/PurchaseSheet', () => ({
  PurchaseSheet: () => null,
}))

const expiresAt = '2099-12-01T00:00:00.000Z'

const product: Product = {
  id: 'quote',
  name: 'Cotización',
  description: '',
  priceCents: 15,
  price: '0.15',
  currency: 'USD',
  grants: [{ type: 'quotes', ttlMinutes: 1440, quantity: 1 }],
}

describe('cotización: permiso agotado tras la descarga', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:pdf'),
      revokeObjectURL: vi.fn(),
    })
    clearQuoteDraft()
    configurePermissionStorage(memoryPermissionStorage())
    resetPermissionStore()
    storeValidatedPermission({
      token: 'jwt-pack',
      verified: {
        orderId: 'pack-1',
        productId: 'entrepreneur-pack',
        permissionExpiresAt: expiresAt,
        grants: [
          { type: 'quotes', expiresAt, quantity: 1 },
          { type: 'calculator:session', expiresAt },
          { type: 'catalog:publish', expiresAt, days: 30 },
        ],
      },
    })
    mocks.fetchProducts.mockResolvedValue([product])
    mocks.consumeGrant.mockResolvedValue({ consumed: true, remaining: 0 })
    mocks.generateQuotePdf.mockResolvedValue(new Uint8Array([1, 2, 3]))
    mocks.deliverBytes.mockResolvedValue('downloaded')
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('deja de ofrecer descargas sin borrar los permisos compartidos de la orden', async () => {
    const user = userEvent.setup()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (1)' }))

    expect(await screen.findByText('PDF descargado.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Descargar PDF (1)' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Comprar para descargar' })).toBeTruthy()
    expect(mocks.consumeGrant).toHaveBeenCalledTimes(1)
    expect(mocks.generateQuotePdf).toHaveBeenCalledWith(
      expect.objectContaining({ generatedAt: expect.any(Date) }),
    )

    const records = getPermissionsSnapshot().records
    expect(records).toHaveLength(1)
    expect(records[0].quoteUsed).toBe(1)
    expect(records[0].grants.map((grant) => grant.type)).toEqual([
      'quotes',
      'calculator:session',
      'catalog:publish',
    ])
    click.mockRestore()
  })

  it('entrega el PDF antes de consumir el grant y confirma la descarga después', async () => {
    const user = userEvent.setup()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (1)' }))

    expect(await screen.findByText('PDF descargado.')).toBeTruthy()
    expect(mocks.deliverBytes).toHaveBeenCalledTimes(1)
    expect(mocks.consumeGrant).toHaveBeenCalledTimes(1)
    expect(mocks.deliverBytes.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.consumeGrant.mock.invocationCallOrder[0],
    )
  })

  it('no consume el grant si la entrega falla', async () => {
    const user = userEvent.setup()
    mocks.deliverBytes.mockRejectedValueOnce(new Error('sin red'))
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (1)' }))

    expect(
      await screen.findByText('No pudimos entregar el archivo. Inténtalo de nuevo.'),
    ).toBeTruthy()
    expect(mocks.consumeGrant).not.toHaveBeenCalled()
    const records = getPermissionsSnapshot().records
    expect(records).toHaveLength(1)
    expect(records[0].quoteUsed).toBe(0)
    expect(screen.getByRole('button', { name: 'Descargar PDF (1)' })).toBeTruthy()
  })

  it('elimina el permiso cuando el backend lo rechaza definitivamente al consumir', async () => {
    const user = userEvent.setup()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    mocks.consumeGrant.mockRejectedValueOnce({
      code: 'PERMISSION_INVALID',
      message: 'Permiso no válido.',
    })
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (1)' }))

    expect(await screen.findByText('Permiso no válido.')).toBeTruthy()
    expect(getPermissionsSnapshot().records).toHaveLength(0)
    expect(screen.queryByRole('button', { name: /Descargar PDF/ })).toBeNull()
  })

  it('no elimina los grants compartidos cuando el backend responde GRANT_EXHAUSTED', async () => {
    const user = userEvent.setup()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    mocks.consumeGrant.mockRejectedValueOnce({
      code: 'GRANT_EXHAUSTED',
      message: 'Sin descargas.',
    })
    render(<QuoteScreen />)

    await user.type(screen.getByLabelText('Nombre del negocio'), 'Taller Sur')
    await user.type(screen.getByLabelText('Descripción'), 'Camisa')
    await user.type(screen.getByLabelText('Precio unitario'), '100')
    await user.click(screen.getByRole('button', { name: 'Descargar PDF (1)' }))

    expect(await screen.findByText('Sin descargas.')).toBeTruthy()
    expect(getPermissionsSnapshot().records).toHaveLength(1)
    expect(getPermissionsSnapshot().records[0].grants).toHaveLength(3)
  })
})
