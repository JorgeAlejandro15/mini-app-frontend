import type { EntitlementStatus } from '../../../lib/permissions/types'
import type { QuoteValidationErrors } from '../types'

export type QuoteActionKind = 'checking' | 'review' | 'retry' | 'buy' | 'download'

export interface QuoteAction {
  kind: QuoteActionKind
  label: string
  disabled: boolean
  reason?: string
}

type QuoteActionInput = {
  status: EntitlementStatus
  errorCount: number
  catalogStatus: 'loading' | 'ready' | 'error'
  hasProducts: boolean
  remaining: number
}

/** Una sola decisión para la acción principal: nunca deshabilitada sin explicación. */
export function quoteAction(input: QuoteActionInput): QuoteAction {
  if (input.status === 'checking') {
    return {
      kind: 'checking',
      label: 'Comprobando acceso…',
      disabled: true,
      reason: 'Estamos verificando tu pago con el servidor.',
    }
  }
  if (input.errorCount > 0) {
    return {
      kind: 'review',
      label: `Revisar datos (${input.errorCount})`,
      disabled: false,
      reason: `Hay ${input.errorCount} ${input.errorCount === 1 ? 'dato por revisar' : 'datos por revisar'} antes de continuar.`,
    }
  }
  if (input.status === 'granted') {
    return {
      kind: 'download',
      label: `Descargar PDF (${input.remaining})`,
      disabled: false,
      reason: undefined,
    }
  }
  if (input.catalogStatus === 'loading') {
    return {
      kind: 'checking',
      label: 'Consultando precio…',
      disabled: true,
      reason: 'Consultando el precio con el servidor.',
    }
  }
  if (input.catalogStatus === 'error' || !input.hasProducts) {
    return {
      kind: 'retry',
      label: 'Reintentar precio',
      disabled: false,
      reason: 'No pudimos consultar el precio. Comprueba tu conexión e inténtalo de nuevo.',
    }
  }
  return {
    kind: 'buy',
    label: 'Comprar para descargar',
    disabled: false,
    reason: undefined,
  }
}

export function countQuoteErrors(errors: QuoteValidationErrors): number {
  return (
    (errors.seller ? 1 : 0) +
    (errors.usdRate ? 1 : 0) +
    (errors.globalDiscount ? 1 : 0) +
    (errors.transport ? 1 : 0) +
    Object.values(errors.items).reduce((total, item) => total + Object.keys(item).length, 0)
  )
}

export function omittedLinesLabel(count: number): string | undefined {
  if (count <= 0) return undefined
  return count === 1
    ? 'Se omitirá 1 línea incompleta del resumen.'
    : `Se omitirán ${count} líneas incompletas del resumen.`
}
