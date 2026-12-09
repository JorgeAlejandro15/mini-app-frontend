import { createId } from '../../../lib/id'
import { isCurrencyCode, type CurrencyCode } from '../../../lib/money/currency'
import { tryParseDecimal } from '../../../lib/money/decimal'
import { CATALOG_ID_MAX, CATALOG_MAX_BYTES, CATALOG_MAX_PRODUCTS } from '../constants'
import type { Catalog, CatalogProduct } from '../types'
import { hasCatalogErrors, normalizeWhatsapp, toCatalogPayload, validateCatalog } from './catalog'

export const CATALOG_EXPORT_KIND = 'qvatools-catalog'
export const CATALOG_EXPORT_SCHEMA_VERSION = 1

export type CatalogImportErrorCode = 'INVALID_JSON' | 'TOO_LARGE' | 'INVALID_CATALOG'

export class CatalogImportError extends Error {
  readonly code: CatalogImportErrorCode

  constructor(code: CatalogImportErrorCode, message: string) {
    super(message)
    this.name = 'CatalogImportError'
    this.code = code
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function invalid(message: string): CatalogImportError {
  return new CatalogImportError('INVALID_CATALOG', message)
}

function readString(value: unknown, field: string): string {
  if (typeof value !== 'string') throw invalidField(field)
  return value.trim()
}

function invalidField(field: string): CatalogImportError {
  return invalid(`El campo ${field} no es válido.`)
}

function readOptionalString(value: unknown, field: string): string {
  if (value === undefined) return ''
  return readString(value, field)
}

function firstError(errors: ReturnType<typeof validateCatalog>): string {
  const itemMessages = Object.values(errors.items).flatMap((item) => Object.values(item))
  return (
    errors.businessName ??
    errors.description ??
    errors.contactWhatsapp ??
    errors.products ??
    itemMessages.find((message): message is string => message !== undefined) ??
    'El catálogo importado no es válido.'
  )
}

export function exportCatalogJson(catalog: Catalog, now = new Date()): string {
  return JSON.stringify(
    {
      schemaVersion: CATALOG_EXPORT_SCHEMA_VERSION,
      kind: CATALOG_EXPORT_KIND,
      exportedAt: now.toISOString(),
      catalog: toCatalogPayload(catalog),
    },
    null,
    2,
  )
}

export function importCatalogJson(
  text: string,
  newId: () => string = createId,
): Catalog {
  if (new TextEncoder().encode(text).length > CATALOG_MAX_BYTES) {
    throw new CatalogImportError('TOO_LARGE', 'El archivo supera el límite de 5 MB.')
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new CatalogImportError('INVALID_JSON', 'El archivo no contiene JSON válido.')
  }

  if (!isRecord(parsed)) throw invalid('El archivo debe contener un catálogo.')

  let raw = parsed
  if (
    isRecord(parsed.catalog) &&
    (parsed.kind === CATALOG_EXPORT_KIND || parsed.schemaVersion === CATALOG_EXPORT_SCHEMA_VERSION)
  ) {
    raw = parsed.catalog
  }

  if (
    typeof raw.businessName !== 'string' ||
    typeof raw.currency !== 'string' ||
    !Array.isArray(raw.products)
  ) {
    throw invalid('Faltan campos obligatorios del catálogo.')
  }

  const currency = readString(raw.currency, 'currency') as CurrencyCode
  if (!isCurrencyCode(currency)) throw invalid('La moneda no es válida.')

  if (raw.products.length < 1 || raw.products.length > CATALOG_MAX_PRODUCTS) {
    throw invalid('El catálogo debe tener entre 1 y 20 productos.')
  }

  const seen = new Set<string>()
  const products: CatalogProduct[] = raw.products.map((entry) => {
    if (!isRecord(entry)) throw invalid('Cada producto debe ser un objeto.')
    if (typeof entry.name !== 'string' || typeof entry.price !== 'string') {
      throw invalid('Faltan campos obligatorios del producto.')
    }

    const parsedPrice = tryParseDecimal(entry.price)
    const price =
      parsedPrice && parsedPrice.gt(0) && parsedPrice.decimalPlaces() <= 2
        ? parsedPrice.toFixed(2)
        : entry.price.trim()

    let id = typeof entry.id === 'string' ? entry.id.trim() : ''
    if (!id || id.length > CATALOG_ID_MAX || seen.has(id)) id = newId()
    seen.add(id)

    return {
      id,
      name: entry.name.trim(),
      description: readOptionalString(entry.description, 'description'),
      price,
      category: readOptionalString(entry.category, 'category'),
      ...(entry.image !== undefined ? { image: readString(entry.image, 'image') } : {}),
    }
  })

  const imported: Catalog = {
    businessName: readString(raw.businessName, 'businessName'),
    description: readOptionalString(raw.description, 'description'),
    currency,
    contactWhatsapp: normalizeWhatsapp(readOptionalString(raw.contactWhatsapp, 'contactWhatsapp')),
    products,
  }

  const errors = validateCatalog(imported)
  if (hasCatalogErrors(errors)) throw invalid(firstError(errors))
  return imported
}
