import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalog } from '../types'
import {
  addCatalogProduct,
  getCatalogDraft,
  removeCatalogProduct,
  replaceCatalogDraft,
  resetCatalogDraft,
  subscribeCatalogDraft,
  updateCatalog,
  updateCatalogProduct,
} from './draftStore'

const fullCatalog = (): Catalog => ({
  businessName: 'Taller Sur',
  description: '',
  currency: 'CUP',
  contactWhatsapp: '',
  products: Array.from({ length: 20 }, (_, index) => ({
    id: `p${index + 1}`,
    name: `Producto ${index + 1}`,
    description: '',
    price: '1',
    category: '',
  })),
})

beforeEach(() => {
  resetCatalogDraft()
})

describe('draftStore', () => {
  it('empieza con un producto y moneda CUP', () => {
    const draft = getCatalogDraft()
    expect(draft.currency).toBe('CUP')
    expect(draft.products).toHaveLength(1)
  })

  it('actualiza un campo y notifica una vez', () => {
    const listener = vi.fn()
    const unsubscribe = subscribeCatalogDraft(listener)
    updateCatalog({ businessName: 'Taller' })
    expect(getCatalogDraft().businessName).toBe('Taller')
    expect(getCatalogDraft().description).toBe('')
    expect(listener).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('añade productos hasta 20', () => {
    const firstId = getCatalogDraft().products[0].id
    expect(addCatalogProduct('p2')).toBe('p2')
    expect(getCatalogDraft().products.map((item) => item.id)).toEqual([firstId, 'p2'])
    for (let index = 3; index <= 20; index += 1) {
      expect(addCatalogProduct(`p${index}`)).toBe(`p${index}`)
    }
    expect(getCatalogDraft().products).toHaveLength(20)
    expect(addCatalogProduct('p21')).toBeNull()
    expect(getCatalogDraft().products).toHaveLength(20)
  })

  it('actualiza y elimina por id sin tocar los desconocidos', () => {
    const firstId = getCatalogDraft().products[0].id
    const before = getCatalogDraft()
    updateCatalogProduct('missing', { name: 'No existe' })
    expect(getCatalogDraft()).toBe(before)

    updateCatalogProduct(firstId, { name: 'Camisa' })
    expect(getCatalogDraft().products[0].name).toBe('Camisa')

    addCatalogProduct('p2')
    removeCatalogProduct('p2')
    expect(getCatalogDraft().products.map((item) => item.id)).toEqual([firstId])

    const current = getCatalogDraft()
    removeCatalogProduct('missing')
    expect(getCatalogDraft()).toBe(current)
  })

  it('reemplaza el borrador y vuelve al inicial con reset', () => {
    const replacement = fullCatalog()
    replaceCatalogDraft(replacement)
    expect(getCatalogDraft()).toEqual(replacement)
    resetCatalogDraft()
    expect(getCatalogDraft().products).toHaveLength(1)
    expect(getCatalogDraft().businessName).toBe('')
  })

  it('mantiene la referencia hasta que cambia el contenido', () => {
    const before = getCatalogDraft()
    expect(getCatalogDraft()).toBe(before)
    updateCatalog({ businessName: 'Taller' })
    expect(getCatalogDraft()).not.toBe(before)
  })
})
