import type { PurchasePhase } from '../../lib/payments/types'

const PHASE_COPY: Record<PurchasePhase, string> = {
  idle: 'Paga con tu saldo QvaPay para continuar.',
  creating: 'Preparando la factura…',
  paying: 'Confirma el pago en la hoja de QvaPay…',
  verifying: 'Confirmando el pago con el servidor…',
  success: 'Pago confirmado por QvaPay.',
  error: 'No se pudo completar la operación.',
  cancelled: 'Pago cancelado. Puedes intentarlo de nuevo.',
  pending: 'El pago aún se está confirmando.',
}

export type PurchaseTone = 'progress' | 'notice' | 'error' | 'success'

export interface PurchaseStatusView {
  text: string
  tone: PurchaseTone
}

const PHASE_TONE: Record<PurchasePhase, PurchaseTone> = {
  idle: 'progress',
  creating: 'progress',
  paying: 'progress',
  verifying: 'progress',
  success: 'success',
  error: 'error',
  cancelled: 'notice',
  pending: 'notice',
}

export function purchaseView(phase: PurchasePhase, message?: string): PurchaseStatusView {
  if ((phase === 'error' || phase === 'pending') && message && message.length > 0) {
    return { text: message, tone: PHASE_TONE[phase] }
  }
  return { text: PHASE_COPY[phase], tone: PHASE_TONE[phase] }
}

export function purchaseCopy(phase: PurchasePhase, message?: string): string {
  return purchaseView(phase, message).text
}

export function sdkAvailabilityMessage(hasSdk: boolean): string {
  return hasSdk ? '' : 'Abre QvaTools dentro de QvaPay para poder pagar.'
}
