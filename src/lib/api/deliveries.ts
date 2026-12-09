import { ApiError, apiRequest } from './client'
import {
  DELIVERY_ID_PATTERN,
  DELIVERY_TOKEN_PATTERN,
} from '../delivery/contracts'
import { toArrayBuffer } from '../download'

export interface DeliveryReceipt {
  id: string
  token: string
  expiresAt: string
}

function isReceipt(value: unknown): value is DeliveryReceipt {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<DeliveryReceipt>
  return (
    typeof candidate.id === 'string' &&
    DELIVERY_ID_PATTERN.test(candidate.id) &&
    typeof candidate.token === 'string' &&
    DELIVERY_TOKEN_PATTERN.test(candidate.token) &&
    typeof candidate.expiresAt === 'string' &&
    Number.isFinite(Date.parse(candidate.expiresAt))
  )
}

/** Sube solo el ciphertext; la clave nunca sale del navegador. */
export async function uploadDelivery(ciphertext: Uint8Array): Promise<DeliveryReceipt> {
  const body = await apiRequest<unknown>('/deliveries', {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body: toArrayBuffer(ciphertext),
  })

  if (!isReceipt(body)) {
    throw new ApiError(
      'INVALID_RESPONSE',
      502,
      'El servidor no devolvió un enlace de descarga válido.',
    )
  }
  return body
}
