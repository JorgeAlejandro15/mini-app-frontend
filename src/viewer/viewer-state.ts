export interface ViewerFailure {
  status: number
  code?: string
  message?: string
  retryAfterSeconds?: number
}

export function viewerErrorMessage(failure: ViewerFailure): string {
  if (failure.status === 0) {
    return 'No pudimos conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.'
  }
  if (failure.status === 404 || failure.code === 'DELIVERY_NOT_FOUND') {
    return 'Este enlace de descarga no existe. Vuelve a generar el archivo desde QvaTools.'
  }
  if (failure.status === 410 || failure.code === 'DELIVERY_EXPIRED') {
    return 'Este enlace caducó o ya se usó. Vuelve a generar el archivo desde QvaTools.'
  }
  if (failure.status === 429) {
    return 'Has hecho demasiadas solicitudes. Espera un minuto e inténtalo de nuevo.'
  }
  if (failure.status === 413) {
    return 'El archivo es demasiado grande para entregarlo por este medio.'
  }
  const safeServerMessage = failure.message?.trim()
  if (failure.status >= 500 && safeServerMessage) return safeServerMessage
  return 'No pudimos descargar el archivo. Vuelve a generar el enlace desde QvaTools.'
}

export function isPdf(type: string): boolean {
  return type === 'application/pdf'
}
