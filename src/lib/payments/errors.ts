const SDK_MESSAGES: Record<string, string> = {
  USER_CANCELLED: '',
  BUSY: 'Ya hay una hoja de pago abierta. Espera un momento.',
  NOT_ALLOWED: 'QvaPay no permite el pago desde esta vista. Abre QvaTools desde la app.',
  NETWORK: 'No hay conexión con QvaPay. Inténtalo de nuevo.',
  FAILED: 'El pago no se completó. Puedes intentarlo otra vez.',
  INVOICE_APP_MISMATCH: 'La factura no pertenece a QvaTools. Crea otra.',
  INVALID_PARAMS: 'La factura no es válida. Crea otra.',
}

const API_MESSAGES: Record<string, string> = {
  PAYMENT_PENDING: 'El pago aún se está confirmando.',
  PAYMENT_EXPIRED: 'La factura ha caducado. Crea una nueva.',
  PAYMENT_CANCELLED: 'El pago fue cancelado.',
  PAYMENT_FAILED: 'El pago no se completó.',
  PAYMENT_AMOUNT_MISMATCH: 'No pudimos validar el importe. No se ha emitido ningún permiso.',
  PAYMENT_REFERENCE_MISMATCH: 'No pudimos validar la referencia del pago.',
  PAYMENT_PROVIDER_ERROR: 'No pudimos comunicarnos con QvaPay. Inténtalo de nuevo.',
  SERVICE_UNAVAILABLE: 'El servicio no está disponible. Inténtalo en unos minutos.',
  PAYMENTS_NOT_CONFIGURED: 'Los pagos no están disponibles en este momento.',
  RATE_LIMITED: 'Has hecho demasiadas solicitudes. Espera un momento.',
  PRODUCT_NOT_FOUND: 'El producto seleccionado no está disponible.',
  GRANT_EXHAUSTED: 'Ya usaste todas las descargas incluidas en tu pago.',
}

export function errorCodeOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  const code = (error as { code: unknown }).code
  return typeof code === 'string' ? code : undefined
}

export function publicMessageOf(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('message' in error)) return undefined
  const message = (error as { message: unknown }).message
  return typeof message === 'string' && message.length > 0 ? message : undefined
}

export function isUserCancelled(error: unknown): boolean {
  return errorCodeOf(error) === 'USER_CANCELLED'
}

export function isDefinitivePermissionError(error: unknown): boolean {
  const code = errorCodeOf(error)
  return (
    code === 'PERMISSION_INVALID' ||
    code === 'PERMISSION_EXPIRED' ||
    code === 'PERMISSION_ALREADY_USED' ||
    code === 'PERMISSION_REQUIRED'
  )
}

export function isTerminalPaymentError(error: unknown): boolean {
  const code = errorCodeOf(error)
  return (
    code === 'PAYMENT_CANCELLED' ||
    code === 'PAYMENT_FAILED' ||
    code === 'PAYMENT_EXPIRED'
  )
}

export function messageForSdkError(error: unknown): string {
  const code = errorCodeOf(error)
  if (code === undefined) return 'No se pudo completar el pago. Inténtalo de nuevo.'
  return SDK_MESSAGES[code] ?? 'No se pudo completar el pago. Inténtalo de nuevo.'
}

export function messageForApiError(error: unknown): string {
  const code = errorCodeOf(error)
  const fallback = code ? API_MESSAGES[code] : undefined
  return publicMessageOf(error) ?? fallback ?? 'No pudimos completar la operación. Inténtalo de nuevo.'
}
