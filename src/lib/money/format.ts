import type { Decimal } from './decimal'
import type { CurrencyCode } from './currency'
import { currencySymbol } from './currency'

/** Formatea un Decimal con separadores de español y signo delante. */
export function formatAmount(value: Decimal, decimals = 2): string {
  const fixed = value.abs().toFixed(decimals)
  const roundsToZero = /^0(?:\.0+)?$/.test(fixed)
  const negative = value.isNegative() && !roundsToZero
  const [integer, fraction] = fixed.split('.')
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const body = fraction ? `${grouped},${fraction}` : grouped
  return negative ? `-${body}` : body
}

/** Importe con símbolo de moneda, listo para mostrar en pantalla. */
export function formatMoney(value: Decimal, currency: CurrencyCode, decimals = 2): string {
  return `${currencySymbol(currency)}\u00a0${formatAmount(value, decimals)}`
}

/**
 * Importe con símbolo y código ISO. Útil donde varias monedas comparten `$`:
 * el símbolo solo no distingue CUP de USD.
 */
export function formatMoneyWithCode(
  value: Decimal,
  currency: CurrencyCode,
  decimals = 2,
): string {
  return `${formatMoney(value, currency, decimals)} ${currency}`
}

/** Porcentaje con dos decimales como máximo y símbolo % sin espacio. */
export function formatPercent(value: Decimal): string {
  return `${formatAmount(value, 2)}%`
}
