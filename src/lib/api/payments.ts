import { apiRequest } from './client'
import type {
  ConsumeGrantResponse,
  CreatePaymentResponse,
  ProductId,
  VerifiedPermission,
  VerifyPaymentResponse,
} from './types'

export function createPayment(
  productId: ProductId,
  idempotencyKey: string,
): Promise<CreatePaymentResponse> {
  return apiRequest<CreatePaymentResponse>('/payments/create', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ productId }),
  })
}

export function verifyPayment(
  orderId: string,
  transactionUuid: string,
): Promise<VerifyPaymentResponse> {
  return apiRequest<VerifyPaymentResponse>('/payments/verify', {
    method: 'POST',
    body: JSON.stringify({ orderId, transactionUuid }),
  })
}

export function consumeGrant(
  permission: string,
  grantType: 'quotes',
  requestId: string,
): Promise<ConsumeGrantResponse> {
  return apiRequest<ConsumeGrantResponse>('/payments/consume', {
    method: 'POST',
    body: JSON.stringify({ permission, grantType, requestId }),
  })
}

export function validatePermission(permission: string): Promise<VerifiedPermission> {
  return apiRequest<VerifiedPermission>('/payments/permission', {
    method: 'POST',
    body: JSON.stringify({ permission }),
  })
}
