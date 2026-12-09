import { ApiError } from '../api/client'
import { errorCodeOf, messageForApiError } from '../payments/errors'

export class DeliveryError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'DeliveryError'
    this.code = code
  }
}

export function messageForDeliveryError(error: unknown): string {
  if (error instanceof DeliveryError) return error.message
  if (error instanceof ApiError || errorCodeOf(error) !== undefined) {
    return messageForApiError(error)
  }
  return 'No pudimos entregar el archivo. Inténtalo de nuevo.'
}
