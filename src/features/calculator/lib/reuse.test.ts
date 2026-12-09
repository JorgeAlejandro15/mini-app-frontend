import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearReusableProducts,
  getSnapshot,
  subscribe,
  syncCatalogProducts,
} from '../../../lib/session/reusableProducts'
import type { ReusableProduct } from '../../../lib/session/reusableProducts'
import { syncCalculatorProducts } from './reuse'

function reusable(id: string): ReusableProduct {
  return { id, name: id, salePrice: '1', currency: 'CUP', source: 'calculator' }
}

beforeEach(() => {
  clearReusableProducts()
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('syncCalculatorProducts', () => {
  it('combina las tres modalidades y conserva las del catálogo', () => {
    syncCatalogProducts([{
      id: 'cat',
      name: 'Catálogo',
      salePrice: '1',
      currency: 'CUP',
      source: 'catalog',
    }])
    syncCalculatorProducts({
      commerce: [reusable('c')],
      production: [reusable('p')],
      services: [reusable('s')],
    })
    vi.advanceTimersByTime(300)
    expect(getSnapshot().map(p => p.id).sort()).toEqual(['c', 'cat', 'p', 's'])
  })

  it('no notifica si el contenido no cambia', () => {
    const listener = vi.fn()
    subscribe(listener)
    syncCalculatorProducts({ commerce: [reusable('c')], production: [], services: [] })
    vi.advanceTimersByTime(300)
    syncCalculatorProducts({ commerce: [reusable('c')], production: [], services: [] })
    vi.advanceTimersByTime(300)
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
