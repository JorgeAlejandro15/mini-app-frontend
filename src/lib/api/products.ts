import { ApiError, apiRequest } from './client'
import { tryParseDecimal } from '../money/decimal'
import { PRODUCT_IDS, type Grant, type GrantType, type Product } from './types'

const PRODUCTS_CACHE_TTL_MS = 5 * 60_000
const GRANT_TYPES: readonly GrantType[] = [
  'calculator:session',
  'quotes',
  'catalog:publish',
]

let cache: { products: Product[]; fetchedAt: number } | null = null

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isIntegerAtLeast(value: unknown, min: number): boolean {
  return typeof value === 'number' && Number.isInteger(value) && value >= min
}

function isGrant(value: unknown): value is Grant {
  if (!isRecord(value)) return false
  if (!GRANT_TYPES.includes(value.type as GrantType)) return false
  if (typeof value.expiresAt !== 'string' || !Number.isFinite(Date.parse(value.expiresAt))) {
    return false
  }
  if (value.quantity !== undefined && !isIntegerAtLeast(value.quantity, 1)) return false
  if (value.days !== undefined && !isIntegerAtLeast(value.days, 1)) return false
  if (value.publishBeforeDays !== undefined && !isIntegerAtLeast(value.publishBeforeDays, 0)) {
    return false
  }
  return true
}

function isProduct(value: unknown): value is Product {
  if (!isRecord(value)) return false
  if (!(PRODUCT_IDS as readonly string[]).includes(value.id as string)) return false
  if (typeof value.name !== 'string' || typeof value.description !== 'string') return false
  if (typeof value.price !== 'string' || tryParseDecimal(value.price)?.gt(0) !== true) {
    return false
  }
  if (!isIntegerAtLeast(value.priceCents, 0)) return false
  if (value.currency !== 'USD') return false
  if (!Array.isArray(value.grants) || !value.grants.every(isGrant)) return false
  return true
}

function parseProductsResponse(value: unknown): Product[] {
  if (!isRecord(value) || !Array.isArray(value.products) || !value.products.every(isProduct)) {
    throw new ApiError(
      'INVALID_RESPONSE',
      502,
      'El servidor devolvió una lista de precios no válida.',
    )
  }
  return value.products
}

export async function fetchProducts(): Promise<Product[]> {
  if (cache && Date.now() - cache.fetchedAt < PRODUCTS_CACHE_TTL_MS) return cache.products
  const response = await apiRequest<unknown>('/products')
  const products = parseProductsResponse(response)
  cache = { products, fetchedAt: Date.now() }
  return products
}

export function clearProductsCache(): void {
  cache = null
}
