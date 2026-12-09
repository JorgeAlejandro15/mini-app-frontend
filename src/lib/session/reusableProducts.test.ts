import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReusableProduct } from './reusableProducts'
import {
  clearReusableProducts,
  getSnapshot,
  publishProduct,
  subscribe,
  syncCatalogProducts,
  syncProducts,
} from './reusableProducts'

const camisa = (overrides: Partial<ReusableProduct> = {}) => ({
  id: 'p1',
  name: 'Camisa',
  salePrice: '120',
  salePriceUsd: '5',
  currency: 'CUP' as const,
  source: 'calculator' as const,
  ...overrides,
})

describe('reusableProducts', () => {
  beforeEach(() => clearReusableProducts())

  it('publica y reemplaza por id', () => {
    publishProduct(camisa())
    publishProduct(camisa({ name: 'Camisa nueva', salePrice: '130' }))

    expect(getSnapshot().map((p) => p.name)).toEqual(['Camisa nueva'])
    expect(getSnapshot()).toHaveLength(1)
  })

  it('notifica y permite darse de baja', () => {
    const listener = vi.fn()
    const unsubscribe = subscribe(listener)
    publishProduct(camisa())

    expect(listener).toHaveBeenCalledOnce()

    unsubscribe()
    publishProduct(camisa({ id: 'p2' }))

    expect(listener).toHaveBeenCalledOnce()
    expect(getSnapshot()).toHaveLength(2)
  })

  it('sincroniza el conjunto y elimina los productos que ya no están', () => {
    publishProduct(camisa())
    syncProducts([camisa({ id: 'p2', name: 'Otro' })])

    expect(getSnapshot().map((product) => product.id)).toEqual(['p2'])
  })

  it('syncCatalogProducts reemplaza solo los productos del catálogo', () => {
    publishProduct(camisa({ id: 'calc', source: 'calculator' }))
    publishProduct(camisa({ id: 'cat-old', source: 'catalog' }))

    syncCatalogProducts([camisa({ id: 'cat-new', source: 'catalog' })])

    expect(getSnapshot().map((product) => product.id)).toEqual(['calc', 'cat-new'])
  })

  it('syncProducts sigue conservando los productos del catálogo', () => {
    publishProduct(camisa({ id: 'cat', source: 'catalog' }))

    syncProducts([camisa({ id: 'calc', source: 'calculator' })])

    expect(getSnapshot().map((product) => product.id)).toEqual(['cat', 'calc'])
  })

  it('se limpia por completo', () => {
    publishProduct(camisa())
    clearReusableProducts()

    expect(getSnapshot()).toEqual([])
  })
})
