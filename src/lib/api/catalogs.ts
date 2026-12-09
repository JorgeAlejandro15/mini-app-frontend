import {
  CATALOG_SLUG_PATTERN,
  type CatalogPayload,
  type PublishedCatalogResponse,
  type PublishCatalogResult,
} from './catalogContracts'
import { apiRequest, ApiError } from './client'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isDate(value: unknown): boolean {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

function isHttpUrl(value: unknown): boolean {
  if (typeof value !== 'string') return false
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function isPublishCatalogResult(value: unknown): value is PublishCatalogResult {
  if (!isRecord(value)) return false
  return (
    typeof value.slug === 'string' &&
    CATALOG_SLUG_PATTERN.test(value.slug) &&
    isHttpUrl(value.publicUrl) &&
    isDate(value.expiresAt)
  )
}

function isPublishedCatalogResponse(
  value: unknown,
  slug: string,
): value is PublishedCatalogResponse {
  if (!isRecord(value)) return false
  if (value.schemaVersion !== 1 || value.slug !== slug) return false
  if (!isDate(value.publishedAt) || !isDate(value.expiresAt)) return false
  if (!isRecord(value.catalog) || !Array.isArray(value.catalog.products)) return false
  return value.catalog.products.length > 0
}

export async function publishCatalog(
  token: string,
  payload: CatalogPayload,
): Promise<PublishCatalogResult> {
  const response = await apiRequest<unknown>('/catalogs/publish', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  })
  if (!isPublishCatalogResult(response)) {
    throw new ApiError('INVALID_RESPONSE', 0, 'El servidor no devolvió una publicación válida.')
  }
  return response
}

export async function fetchPublicCatalog(slug: string): Promise<PublishedCatalogResponse> {
  const response = await apiRequest<unknown>(`/catalogs/${encodeURIComponent(slug)}`)
  if (!isPublishedCatalogResponse(response, slug)) {
    throw new ApiError('INVALID_RESPONSE', 0, 'No pudimos leer el catálogo.')
  }
  return response
}
