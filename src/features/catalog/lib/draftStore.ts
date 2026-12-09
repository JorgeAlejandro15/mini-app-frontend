import { useSyncExternalStore } from 'react'
import { CATALOG_MAX_PRODUCTS } from '../constants'
import type { Catalog, CatalogProduct } from '../types'
import { createCatalogProduct, createEmptyCatalog } from './catalog'

let draft: Catalog = createEmptyCatalog()
const listeners = new Set<() => void>()

function notify(): void {
  for (const listener of listeners) listener()
}

export function getCatalogDraft(): Catalog {
  return draft
}

export function subscribeCatalogDraft(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useCatalogDraft(): Catalog {
  return useSyncExternalStore(subscribeCatalogDraft, getCatalogDraft, getCatalogDraft)
}

export function updateCatalog(patch: Partial<Catalog>): void {
  draft = { ...draft, ...patch }
  notify()
}

export function replaceCatalogDraft(catalog: Catalog): void {
  draft = catalog
  notify()
}

export function addCatalogProduct(id?: string): string | null {
  if (draft.products.length >= CATALOG_MAX_PRODUCTS) return null
  const product = createCatalogProduct(id)
  draft = { ...draft, products: [...draft.products, product] }
  notify()
  return product.id
}

export function updateCatalogProduct(id: string, patch: Partial<CatalogProduct>): void {
  const index = draft.products.findIndex((product) => product.id === id)
  if (index === -1) return
  const products = [...draft.products]
  products[index] = { ...products[index], ...patch }
  draft = { ...draft, products }
  notify()
}

export function removeCatalogProduct(id: string): void {
  const products = draft.products.filter((product) => product.id !== id)
  if (products.length === draft.products.length) return
  draft = { ...draft, products }
  notify()
}

export function resetCatalogDraft(): void {
  draft = createEmptyCatalog()
  notify()
}
