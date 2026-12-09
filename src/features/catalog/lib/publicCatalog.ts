import { ApiError } from '../../../lib/api/client'
import { createId } from '../../../lib/id'
import { isCurrencyCode } from '../../../lib/money/currency'
import { errorCodeOf } from '../../../lib/payments/errors'
import {
  CATALOG_ID_MAX,
  CATALOG_MAX_PRODUCTS,
  CATALOG_PUBLIC_PATH,
  CATALOG_SLUG_PATTERN,
} from '../constants'
import type { Catalog, CatalogProduct, PublicCatalog, PublishedCatalogResponse } from '../types'
import { hasCatalogErrors, normalizeWhatsapp, validateCatalog } from './catalog'

export function catalogSlugFromPath(pathname: string): string | null {
  if (pathname === CATALOG_PUBLIC_PATH) return ''
  const prefix = `${CATALOG_PUBLIC_PATH}/`
  if (!pathname.startsWith(prefix)) return null
  const segment = pathname.slice(prefix.length).replace(/\/+$/, '')
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function isValidCatalogSlug(slug: string): boolean {
  return CATALOG_SLUG_PATTERN.test(slug)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parsePublicCatalog(
  response: PublishedCatalogResponse,
  newId: () => string = createId,
): PublicCatalog {
  if (
    !isRecord(response) ||
    !isRecord(response.catalog) ||
    typeof response.catalog.businessName !== 'string' ||
    typeof response.catalog.currency !== 'string' ||
    !isCurrencyCode(response.catalog.currency) ||
    !Array.isArray(response.catalog.products)
  ) {
    throw new ApiError('INVALID_RESPONSE', 0, 'El catálogo recibido no es válido.')
  }

  const source = response.catalog
  if (source.products.length < 1 || source.products.length > CATALOG_MAX_PRODUCTS) {
    throw new ApiError('INVALID_RESPONSE', 0, 'El catálogo recibido no es válido.')
  }
  if (
    (source.description !== undefined && typeof source.description !== 'string') ||
    (source.contactWhatsapp !== undefined && typeof source.contactWhatsapp !== 'string')
  ) {
    throw new ApiError('INVALID_RESPONSE', 0, 'El catálogo recibido no es válido.')
  }

  const seen = new Set<string>()
  const products: CatalogProduct[] = source.products.map((entry) => {
    if (
      !isRecord(entry) ||
      typeof entry.name !== 'string' ||
      typeof entry.price !== 'string' ||
      (entry.description !== undefined && typeof entry.description !== 'string') ||
      (entry.category !== undefined && typeof entry.category !== 'string') ||
      (entry.image !== undefined && typeof entry.image !== 'string')
    ) {
      throw new ApiError('INVALID_RESPONSE', 0, 'El catálogo recibido no es válido.')
    }

    let id = typeof entry.id === 'string' ? entry.id : ''
    if (!id || id.length > CATALOG_ID_MAX || seen.has(id)) id = newId()
    seen.add(id)

    return {
      id,
      name: entry.name,
      description: typeof entry.description === 'string' ? entry.description : '',
      price: entry.price,
      category: typeof entry.category === 'string' ? entry.category : '',
      ...(typeof entry.image === 'string' ? { image: entry.image } : {}),
    }
  })

  const catalog: Catalog = {
    businessName: source.businessName,
    description: typeof source.description === 'string' ? source.description : '',
    currency: source.currency,
    contactWhatsapp: normalizeWhatsapp(
      typeof source.contactWhatsapp === 'string' ? source.contactWhatsapp : '',
    ),
    products,
  }

  if (hasCatalogErrors(validateCatalog(catalog))) {
    throw new ApiError('INVALID_RESPONSE', 0, 'El catálogo recibido no es válido.')
  }

  return {
    slug: response.slug,
    publishedAt: response.publishedAt,
    expiresAt: response.expiresAt,
    catalog,
  }
}

export function catalogDocumentTitle(businessName: string): string {
  const name = businessName.trim()
  return name ? `${name} · Catálogo` : 'Catálogo'
}

export function publicCatalogErrorState(error: unknown): {
  status: 'not-found' | 'expired' | 'error'
  message: string
  retryable: boolean
} {
  const code = errorCodeOf(error)
  if (code === 'CATALOG_NOT_FOUND') {
    return { status: 'not-found', message: 'No encontramos este catálogo.', retryable: false }
  }
  if (code === 'CATALOG_EXPIRED') {
    return { status: 'expired', message: 'Este catálogo ha caducado.', retryable: false }
  }
  if (code === 'NETWORK' || code === 'SERVICE_UNAVAILABLE' || code === 'RATE_LIMITED') {
    return {
      status: 'error',
      message: 'No pudimos cargar el catálogo. Comprueba tu conexión.',
      retryable: true,
    }
  }
  return {
    status: 'error',
    message: 'No pudimos mostrar el catálogo.',
    retryable: false,
  }
}
