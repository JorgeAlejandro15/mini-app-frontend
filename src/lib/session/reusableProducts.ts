import type { CurrencyCode } from '../money/currency'

export interface ReusableProduct {
  id: string
  name: string
  salePrice: string
  salePriceUsd?: string
  currency: CurrencyCode
  source: 'calculator' | 'catalog'
}

let products: ReusableProduct[] = []
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) listener()
}

/** Devuelve la misma referencia hasta que cambia el contenido (useSyncExternalStore). */
export function getSnapshot(): ReusableProduct[] {
  return products
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function publishProduct(product: ReusableProduct): void {
  const index = products.findIndex((item) => item.id === product.id)
  products =
    index === -1
      ? [...products, product]
      : products.map((item, position) => (position === index ? product : item))
  notify()
}

/** Reemplaza el conjunto publicado por la calculadora, conservando los del catálogo. */
export function syncProducts(next: ReusableProduct[]): void {
  products = [...products.filter((item) => item.source === 'catalog'), ...next]
  notify()
}

/** Reemplaza solo los productos del catálogo, conservando los de la calculadora. */
export function syncCatalogProducts(next: ReusableProduct[]): void {
  products = [...products.filter((item) => item.source !== 'catalog'), ...next]
  notify()
}

export function clearReusableProducts(): void {
  products = []
  notify()
}
