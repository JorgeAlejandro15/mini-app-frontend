import { tryParseDecimal } from '../../../lib/money/decimal'
import { errorCodeOf, messageForApiError } from '../../../lib/payments/errors'
import type { EntitlementStatus } from '../../../lib/permissions/types'
import type { ReusableProduct } from '../../../lib/session/reusableProducts'
import type { Catalog } from '../types'

export interface CatalogPrimaryActionInput {
  status: EntitlementStatus
  valid: boolean
  busy: boolean
  compressing: boolean
  days?: number
  hasProducts: boolean
  canBuy: boolean
}

export interface CatalogPrimaryAction {
  label: string
  disabled: boolean
  opensSheet: boolean
}

export function catalogPrimaryAction(input: CatalogPrimaryActionInput): CatalogPrimaryAction {
  const { status, valid, busy, compressing, days, hasProducts, canBuy } = input

  if (status === 'checking') {
    return { label: 'Comprobando acceso…', disabled: true, opensSheet: false }
  }
  if (busy) return { label: 'Publicando…', disabled: true, opensSheet: false }
  if (compressing) return { label: 'Comprimiendo foto…', disabled: true, opensSheet: false }
  if (!hasProducts) return { label: 'Añade productos', disabled: true, opensSheet: false }
  if (!valid) return { label: 'Completa el catálogo', disabled: true, opensSheet: false }
  if (status === 'granted') {
    return { label: `Publicar catálogo (${days ?? 30} días)`, disabled: false, opensSheet: false }
  }
  if (!canBuy) {
    return { label: 'Precios no disponibles', disabled: true, opensSheet: false }
  }
  return { label: 'Comprar publicación', disabled: false, opensSheet: true }
}

const FAILURE_MESSAGES: Record<string, string> = {
  PERMISSION_ALREADY_USED: 'Este permiso ya se usó para otro catálogo. Compra uno nuevo para publicar este.',
  PERMISSION_INVALID: 'El permiso no es válido. Compra uno nuevo para publicar.',
  PERMISSION_EXPIRED: 'El permiso caducó. Compra uno nuevo para publicar.',
  PERMISSION_REQUIRED: 'Necesitas un permiso de publicación.',
  NETWORK: 'No pudimos confirmar la publicación. Revisa tu conexión y reintenta; el permiso se conserva.',
  REQUEST_IN_PROGRESS: 'La publicación anterior aún se está procesando. Espera un momento y reintenta.',
  PAYLOAD_TOO_LARGE: 'El catálogo supera el límite de 5 MB. Reduce las fotos.',
}

const PERMISSION_CODES = new Set([
  'PERMISSION_ALREADY_USED',
  'PERMISSION_INVALID',
  'PERMISSION_EXPIRED',
  'PERMISSION_REQUIRED',
])

export function catalogPublishFailure(error: unknown): {
  message: string
  removePermission: boolean
  canRetry: boolean
} {
  const code = errorCodeOf(error)
  const removePermission = code !== undefined && PERMISSION_CODES.has(code)
  return {
    message: (code && FAILURE_MESSAGES[code]) || messageForApiError(error),
    removePermission,
    canRetry: !removePermission,
  }
}

export function catalogReusableProducts(catalog: Catalog): ReusableProduct[] {
  return catalog.products.map((product) => {
    const normalized = tryParseDecimal(product.price)?.toFixed(2)
    return {
      id: `catalog:${product.id}`,
      name: product.name,
      salePrice: normalized ?? product.price,
      currency: catalog.currency,
      source: 'catalog',
      ...(catalog.currency === 'USD' && normalized ? { salePriceUsd: normalized } : {}),
    }
  })
}
