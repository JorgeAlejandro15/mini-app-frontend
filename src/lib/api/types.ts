export const PRODUCT_IDS = [
  'calculator',
  'catalog-30d',
  'catalog-90d',
  'quote',
  'quote-pack-5',
  'entrepreneur-pack',
] as const

export type ProductId = (typeof PRODUCT_IDS)[number]

export type GrantType = 'calculator:session' | 'quotes' | 'catalog:publish'

/** Plantilla de permiso del catálogo: el backend aún no ha fijado una fecha. */
export interface ProductGrant {
  type: GrantType
  ttlMinutes: number
  quantity?: number
  days?: number
  publishBeforeDays?: number
}

/** Permiso ya emitido tras un pago: aquí sí hay una caducidad absoluta. */
export interface Grant {
  type: GrantType
  expiresAt: string
  quantity?: number
  days?: number
  publishBeforeDays?: number
}

export interface Product {
  id: ProductId
  name: string
  description: string
  priceCents: number
  price: string
  currency: 'USD'
  grants: ProductGrant[]
}

export interface CreatePaymentResponse {
  orderId: string
  transactionUuid: string
  amount: string
  amountCents: number
  currency: 'USD'
  expiresAt: string
  payUrl: string
  status: 'paid' | 'pending'
}

export interface VerifyPaymentResponse {
  orderId: string
  productId: ProductId
  status: 'paid'
  permission: string
  permissionExpiresAt: string
  grants: Grant[]
}

export interface VerifiedPermission {
  orderId: string
  productId: ProductId
  permissionExpiresAt: string
  grants: Grant[]
}

export interface ConsumeGrantResponse {
  orderId: string
  productId: ProductId
  grantType: 'quotes'
  consumed: true
  remaining: number
  expiresAt: string
  duplicate?: boolean
}

export interface ApiErrorShape {
  statusCode: number
  code: string
  message: string
  details: unknown[]
  requestId?: string
  retryAfterSeconds?: number
}
