import { createId } from '../../../lib/id'
import { Decimal, tryParseDecimal } from '../../../lib/money/decimal'
import {
  CATALOG_BUSINESS_NAME_MAX,
  CATALOG_CATEGORY_MAX,
  CATALOG_DESCRIPTION_MAX,
  CATALOG_ID_MAX,
  CATALOG_MAX_BYTES,
  CATALOG_MAX_PRODUCTS,
  CATALOG_PRODUCT_DESCRIPTION_MAX,
  CATALOG_PRODUCT_NAME_MAX,
  CATALOG_WHATSAPP_PATTERN,
} from '../constants'
import type {
  Catalog,
  CatalogGroup,
  CatalogPayload,
  CatalogProduct,
  CatalogProductErrors,
  CatalogValidationErrors,
} from '../types'
import { isCatalogImage } from './image'

export function validCatalogPrice(raw: string): Decimal | null {
  const value = tryParseDecimal(raw)
  if (!value || !value.gt(0) || value.decimalPlaces() > 2) return null
  return value
}

export function createCatalogProduct(id: string = createId()): CatalogProduct {
  return { id, name: '', description: '', price: '', category: '' }
}

export function createEmptyCatalog(productId?: string): Catalog {
  return {
    businessName: '',
    description: '',
    currency: 'CUP',
    contactWhatsapp: '',
    products: [createCatalogProduct(productId)],
  }
}

export function normalizeWhatsapp(raw: string): string {
  const text = raw.trim()
  const digits = text.replace(/\D/g, '')
  if (!digits) return ''
  return text.startsWith('+') ? `+${digits}` : digits
}

export function deriveCategories(products: CatalogProduct[]): string[] {
  const categories: string[] = []
  for (const product of products) {
    const category = product.category.trim()
    if (category && !categories.includes(category)) categories.push(category)
  }
  return categories
}

export function toCatalogPayload(catalog: Catalog): CatalogPayload {
  const categories = deriveCategories(catalog.products)
  const contactWhatsapp = normalizeWhatsapp(catalog.contactWhatsapp)

  return {
    businessName: catalog.businessName.trim(),
    ...(catalog.description.trim() ? { description: catalog.description.trim() } : {}),
    currency: catalog.currency,
    ...(contactWhatsapp ? { contactWhatsapp } : {}),
    ...(categories.length > 0 ? { categories } : {}),
    products: catalog.products.map((product) => {
      const price = validCatalogPrice(product.price)
      const description = product.description.trim()
      const category = product.category.trim()
      return {
        id: product.id.trim(),
        name: product.name.trim(),
        ...(description ? { description } : {}),
        price: price ? price.toFixed(2) : product.price.trim(),
        ...(category ? { category } : {}),
        ...(product.image ? { image: product.image } : {}),
      }
    }),
  }
}

export function catalogSizeBytes(catalog: Catalog): number {
  return new TextEncoder().encode(JSON.stringify(toCatalogPayload(catalog))).length
}

export function validateCatalog(catalog: Catalog): CatalogValidationErrors {
  const items = Object.create(null) as Record<string, CatalogProductErrors>
  const errors: CatalogValidationErrors = { items }

  const businessName = catalog.businessName.trim()
  if (!businessName || businessName.length > CATALOG_BUSINESS_NAME_MAX) {
    errors.businessName = 'Escribe el nombre del negocio (máximo 120 caracteres).'
  }
  if (catalog.description.length > CATALOG_DESCRIPTION_MAX) {
    errors.description = 'La descripción no puede superar 1.000 caracteres.'
  }

  const whatsapp = normalizeWhatsapp(catalog.contactWhatsapp)
  if (whatsapp && !CATALOG_WHATSAPP_PATTERN.test(whatsapp)) {
    errors.contactWhatsapp = 'Escribe un WhatsApp válido.'
  }

  if (catalog.products.length < 1 || catalog.products.length > CATALOG_MAX_PRODUCTS) {
    errors.products = 'El catálogo debe tener entre 1 y 20 productos.'
  }

  for (const product of catalog.products) {
    const item: CatalogProductErrors = {}
    const name = product.name.trim()
    const category = product.category.trim()

    if (!name || name.length > CATALOG_PRODUCT_NAME_MAX) {
      item.name = 'Escribe el nombre del producto (máximo 120 caracteres).'
    }
    if (product.description.length > CATALOG_PRODUCT_DESCRIPTION_MAX) {
      item.description = 'La descripción no puede superar 1.000 caracteres.'
    }
    if (!validCatalogPrice(product.price)) {
      item.price = 'Introduce un precio positivo con hasta 2 decimales.'
    }
    if (category.length > CATALOG_CATEGORY_MAX) {
      item.category = 'La categoría no puede superar 60 caracteres.'
    }
    if (product.image !== undefined && !isCatalogImage(product.image)) {
      item.image = 'Usa una foto JPEG, PNG o WebP de hasta 1,5 MB.'
    }
    if (!product.id || product.id.length > CATALOG_ID_MAX) {
      errors.products = errors.products ?? 'Algún producto no tiene un id válido.'
    }
    if (Object.keys(item).length > 0) errors.items[product.id] = item
  }

  if (catalogSizeBytes(catalog) > CATALOG_MAX_BYTES) {
    errors.products = 'El catálogo supera el límite de 5 MB.'
  }

  return errors
}

export function hasCatalogErrors(errors: CatalogValidationErrors): boolean {
  return Boolean(
    errors.businessName ||
      errors.description ||
      errors.contactWhatsapp ||
      errors.products ||
      Object.keys(errors.items).length > 0,
  )
}

export function groupCatalogProducts(products: CatalogProduct[]): CatalogGroup[] {
  const groups: CatalogGroup[] = []
  const byCategory = new Map<string, CatalogGroup>()
  const withoutCategory: CatalogProduct[] = []

  for (const product of products) {
    const category = product.category.trim()
    if (!category) {
      withoutCategory.push(product)
      continue
    }
    let group = byCategory.get(category)
    if (!group) {
      group = { category, products: [] }
      groups.push(group)
      byCategory.set(category, group)
    }
    group.products.push(product)
  }

  if (withoutCategory.length > 0) {
    groups.push({ category: null, products: withoutCategory })
  }
  return groups
}

export function formatCatalogSize(bytes: number): string {
  const megabytes = bytes / (1024 * 1024)
  if (megabytes < 0.1) return '<0,1 MB'
  return `${megabytes.toFixed(1).replace('.', ',')} MB`
}
