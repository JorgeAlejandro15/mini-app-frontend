// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Product } from '../../lib/api/types'
import { HomeScreen } from './HomeScreen'

const { fetchProducts, clearProductsCache } = vi.hoisted(() => ({
  fetchProducts: vi.fn(),
  clearProductsCache: vi.fn(),
}))

vi.mock('../../lib/api/products', () => ({ fetchProducts, clearProductsCache }))

const product = (
  id: Product['id'],
  price: string,
  grants: Product['grants'] = [],
): Product => ({
  id,
  name: id,
  description: '',
  priceCents: 19,
  price,
  currency: 'USD',
  grants,
})

const catalog = [
  product('calculator', '0.25', [{ type: 'calculator:session', ttlMinutes: 30 }]),
  product('catalog-30d', '1.50'),
  product('catalog-90d', '2.00'),
  product('quote', '0.20'),
]

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('HomeScreen', () => {
  it('muestra los precios reales de /api/products', async () => {
    fetchProducts.mockResolvedValue(catalog)
    render(<HomeScreen onNavigate={vi.fn()} />)

    expect(await screen.findByText('0,25 USD · 30 min')).toBeTruthy()
    expect(screen.getByText('desde 1,50 USD')).toBeTruthy()
    expect(screen.getByText('0,20 USD')).toBeTruthy()
    expect(screen.queryByText(/0,19 USD/)).toBeNull()
    expect(screen.queryByText(/0,15 USD/)).toBeNull()
  })

  it('no muestra precios fijos si /api/products falla y permite reintentar', async () => {
    const user = userEvent.setup()
    fetchProducts.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(catalog)
    render(<HomeScreen onNavigate={vi.fn()} />)

    const retry = await screen.findByText('Reintentar precios')
    expect(screen.queryByText(/0,19 USD|0,99 USD|0,15 USD/)).toBeNull()
    await user.click(retry)

    expect(clearProductsCache).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('0,25 USD · 30 min')).toBeTruthy()
  })

  it('muestra Consultando precio… mientras carga', () => {
    fetchProducts.mockReturnValue(new Promise(() => {}))
    render(<HomeScreen onNavigate={vi.fn()} />)

    expect(screen.getAllByText('Consultando precio…').length).toBeGreaterThanOrEqual(1)
  })
})
