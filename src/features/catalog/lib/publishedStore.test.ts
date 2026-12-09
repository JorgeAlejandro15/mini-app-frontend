import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Catalog } from '../types'
import {
  getPublishedCatalog,
  resetPublishedCatalog,
  setPublishedCatalog,
  subscribePublishedCatalog,
} from './publishedStore'

const validCatalog = (): Catalog => ({
  businessName: 'Taller Sur',
  description: '',
  currency: 'CUP',
  contactWhatsapp: '',
  products: [{ id: 'p1', name: 'Camisa', description: '', price: '120', category: '' }],
})

const result = {
  slug: 'A'.repeat(22),
  publicUrl: `http://localhost:5173/catalogo/${'A'.repeat(22)}`,
  expiresAt: '2026-12-26T00:00:00.000Z',
}

beforeEach(() => {
  resetPublishedCatalog()
})

describe('publishedStore', () => {
  it('guarda una copia inmutable y no se contamina con el borrador', () => {
    const catalog = validCatalog()
    setPublishedCatalog({ result, catalog })
    catalog.products[0].name = 'Mutado'

    const snapshot = getPublishedCatalog()
    expect(snapshot?.catalog.products[0].name).toBe('Camisa')
    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(Object.isFrozen(snapshot?.catalog.products[0])).toBe(true)
  })

  it('notifica al publicar y al resetear', () => {
    const listener = vi.fn()
    const unsubscribe = subscribePublishedCatalog(listener)
    setPublishedCatalog({ result, catalog: validCatalog() })
    expect(listener).toHaveBeenCalledTimes(1)
    resetPublishedCatalog()
    expect(listener).toHaveBeenCalledTimes(2)
    unsubscribe()
  })

  it('conserva los datos de la respuesta', () => {
    setPublishedCatalog({ result, catalog: validCatalog() })
    const snapshot = getPublishedCatalog()
    expect(snapshot?.slug).toBe(result.slug)
    expect(snapshot?.publicUrl).toBe(result.publicUrl)
    expect(snapshot?.expiresAt).toBe(result.expiresAt)
  })
})
