import Decimal from 'decimal.js'

// Configuración global: 28 dígitos significativos y redondeo comercial.
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_UP })

export { Decimal }

export const ZERO = new Decimal(0)
export const ONE = new Decimal(1)
export const HUNDRED = new Decimal(100)

/**
 * Normaliza los separadores que un usuario puede escribir en un campo monetario.
 * Acepta `1234.56`, `1234,56`, `1,234.56`, `1.234,56`, `1.000` y `1.000.000`.
 * La coma suelta siempre es decimal (`1,000` → 1); los miles con coma solo
 * aparecen en entradas mixtas como `1,234.56`.
 */
function isThousandsHead(value: string): boolean {
  return /^[+-]?[1-9]\d{0,2}$/.test(value)
}

function isThousandsTail(parts: string[]): boolean {
  return parts.length > 1 && parts.slice(1).every((part) => /^\d{3}$/.test(part))
}

function normalize(raw: string): string {
  const text = raw.replace(/\s/g, '')
  const hasComma = text.includes(',')
  const hasDot = text.includes('.')

  if (hasComma && hasDot) {
    const decimalSeparatorIsComma = text.lastIndexOf(',') > text.lastIndexOf('.')
    const decimalIndex = decimalSeparatorIsComma ? text.lastIndexOf(',') : text.lastIndexOf('.')
    const integerPart = text.slice(0, decimalIndex)
    const decimalPart = text.slice(decimalIndex + 1)
    const thousandsSeparator = decimalSeparatorIsComma ? '.' : ','
    if (integerPart.includes(thousandsSeparator)) {
      const groups = integerPart.split(thousandsSeparator)
      const validThousands = isThousandsHead(groups[0] ?? '')
        && groups.slice(1).every((part) => /^\d{3}$/.test(part))
      if (!validThousands) return text
      return `${groups.join('')}.${decimalPart}`
    }
    return `${integerPart}.${decimalPart}`
  }

  if (hasComma) {
    const parts = text.split(',')
    return parts.length === 2 ? `${parts[0]}.${parts[1]}` : text
  }

  if (hasDot) {
    const parts = text.split('.')
    if (isThousandsHead(parts[0] ?? '') && isThousandsTail(parts)) {
      return parts.join('')
    }
    return text
  }

  return text
}

/** Parsea texto monetario sin perder precisión. Devuelve `null` si no es válido. */
export function tryParseDecimal(
  raw: string | number | Decimal | null | undefined,
): Decimal | null {
  if (raw == null) return null
  if (raw instanceof Decimal) return raw.isFinite() ? raw : null
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? new Decimal(raw) : null
  }

  const cleaned = normalize(raw)
  if (!cleaned || !/^[+-]?\d*\.?\d*$/.test(cleaned) || cleaned === '+' || cleaned === '-') {
    return null
  }

  try {
    const value = new Decimal(cleaned)
    return value.isFinite() ? value : null
  } catch {
    return null
  }
}

/** Parsea texto monetario con un valor por defecto seguro. */
export function parseDecimal(
  raw: string | number | Decimal | null | undefined,
  fallback: Decimal = ZERO,
): Decimal {
  return tryParseDecimal(raw) ?? fallback
}

/** División que nunca produce `NaN` cuando el denominador es cero. */
export function safeDivide(numerator: Decimal, denominator: Decimal): Decimal {
  return denominator.isZero() ? ZERO : numerator.div(denominator)
}
