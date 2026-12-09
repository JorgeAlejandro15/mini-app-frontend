import type { EntitlementStatus } from '../../../lib/permissions/types'

export interface CalculatorPurchaseAction {
  label: string
  disabled: boolean
  opensSheet: boolean
  retryPrice: boolean
}

export function calculatorPurchaseAction(input: {
  status: EntitlementStatus
  hasItems: boolean
  price: string | null
  expired: boolean
}): CalculatorPurchaseAction {
  if (input.status === 'checking') {
    return { label: 'Comprobando acceso…', disabled: true, opensSheet: false, retryPrice: false }
  }
  if (!input.hasItems) {
    return { label: 'Añade un ítem para empezar', disabled: true, opensSheet: false, retryPrice: false }
  }
  if (input.status === 'granted') {
    return { label: 'Descargar informe PDF', disabled: false, opensSheet: false, retryPrice: false }
  }
  if (!input.price) {
    return {
      label: 'No pudimos consultar el importe a pagar · Reintentar',
      disabled: false,
      opensSheet: false,
      retryPrice: true,
    }
  }
  return {
    label: `Pagar ${input.price} · informe incluido`,
    disabled: false,
    opensSheet: true,
    retryPrice: false,
  }
}
