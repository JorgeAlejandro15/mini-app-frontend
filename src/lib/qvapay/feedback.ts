import type { PurchaseOutcome } from '../payments/types'
import { getQvaPay } from './sdk'
import type { QvaPaySDK } from './types'

export type ToastType = 'info' | 'success' | 'error'

const MAX_TOAST_LENGTH = 120

/** Aviso nativo breve. Fuera de QvaPay la interfaz web ya muestra el estado. */
export async function showNativeToast(
  sdk: QvaPaySDK | undefined,
  message: string,
  type: ToastType,
): Promise<void> {
  try {
    const toast = sdk?.ui?.toast
    if (!toast) return
    await toast(message.slice(0, MAX_TOAST_LENGTH), { type })
  } catch {
    // SDK ausente, versión antigua o parámetros inválidos: no interrumpir el flujo.
  }
}

/** Solo se celebra después de que el backend haya verificado y validado el permiso. */
export function shouldCelebrate(kind: PurchaseOutcome['kind']): boolean {
  return kind === 'success'
}

export async function celebratePurchase(sdk: QvaPaySDK | undefined = getQvaPay()): Promise<void> {
  await showNativeToast(sdk, 'Pago confirmado. Ya puedes continuar.', 'success')

  try {
    const haptic = sdk?.ui?.haptic
    if (!haptic) return
    await haptic('success')
  } catch {
    // La vibración es opcional y su detección no debe interrumpir el flujo.
  }
}
