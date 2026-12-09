import type { CurrencyCode } from '../money/currency'

/** Contrato compartido entre el cliente API y la feature de catálogos. */
export const CATALOG_SLUG_PATTERN = /^[A-Za-z0-9_-]{22}$/

export interface CatalogProductPayload {
  id?: string
  name: string
  description?: string
  price: string
  category?: string
  image?: string
}

export interface CatalogPayload {
  businessName: string
  description?: string
  currency: CurrencyCode
  contactWhatsapp?: string
  categories?: string[]
  products: CatalogProductPayload[]
}

export interface PublishCatalogResult {
  slug: string
  publicUrl: string
  expiresAt: string
}

export interface PublishedCatalogResponse {
  schemaVersion: 1
  slug: string
  publishedAt: string
  expiresAt: string
  catalog: CatalogPayload
}
