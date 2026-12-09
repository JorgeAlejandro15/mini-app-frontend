import type { CurrencyCode } from '../../lib/money/currency'

export type {
  CatalogProductPayload,
  CatalogPayload,
  PublishCatalogResult,
  PublishedCatalogResponse,
} from '../../lib/api/catalogContracts'

export interface CatalogProduct {
  id: string
  name: string
  description: string
  price: string
  category: string
  image?: string
}

export interface Catalog {
  businessName: string
  description: string
  currency: CurrencyCode
  contactWhatsapp: string
  products: CatalogProduct[]
}

export interface CatalogGroup {
  category: string | null
  products: CatalogProduct[]
}

export interface CatalogProductErrors {
  name?: string
  description?: string
  price?: string
  category?: string
  image?: string
}

export interface CatalogValidationErrors {
  businessName?: string
  description?: string
  contactWhatsapp?: string
  products?: string
  items: Record<string, CatalogProductErrors>
}

export interface PublishedCatalogSnapshot {
  slug: string
  publicUrl: string
  expiresAt: string
  catalog: Catalog
}

export interface PublicCatalog {
  slug: string
  publishedAt: string
  expiresAt: string
  catalog: Catalog
}
