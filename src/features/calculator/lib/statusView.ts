import { parseDecimal } from '../../../lib/money/decimal'
import { formatAmount } from '../../../lib/money/format'
import type { PriceStatus } from '../types'

export function remainingMinutes(remainingMs: number): number {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return 0
  return Math.ceil(remainingMs / 60_000)
}

export function sessionWarning(remainingMs: number): 'five' | 'one' | null {
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) return null
  const minutes = remainingMs / 60_000
  if (minutes <= 1) return 'one'
  if (minutes <= 5) return 'five'
  return null
}

export function sessionTimeLabel(remainingMs: number, expired: boolean): string {
  if (expired || remainingMs <= 0) return 'Sesión terminada'
  if (remainingMs < 60_000) return 'Queda menos de 1 min'
  return `Quedan ${remainingMinutes(remainingMs)} min`
}

export function formatPayPrice(raw: string): string {
  return `${formatAmount(parseDecimal(raw), 2)} USD`
}

export function invalidItemsLabel(count: number, verb: 'Revisa' | 'Revisar'): string {
  return `${verb} ${count} ${count === 1 ? 'ítem incompleto' : 'ítems incompletos'}`
}

export interface PriceView {
  label: string
  disabled: boolean
  retry: boolean
}

export function priceView(status: PriceStatus, price: string | null, locked: boolean): PriceView {
  if (!locked) {
    return { label: 'Descargar informe PDF', disabled: false, retry: false }
  }
  if (status === 'loading') {
    return { label: 'Consultando precio…', disabled: true, retry: false }
  }
  if (status !== 'ready' || !price) {
    return { label: 'No pudimos consultar el importe a pagar · Reintentar', disabled: false, retry: true }
  }
  return { label: `Pagar ${price} · informe incluido`, disabled: false, retry: false }
}
