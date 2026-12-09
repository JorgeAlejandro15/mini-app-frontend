import { Decimal, HUNDRED, ONE, ZERO, tryParseDecimal } from '../../../lib/money/decimal'
import type { ReusableProduct } from '../../../lib/session/reusableProducts'
import type {
  Quote,
  QuoteCalculation,
  QuoteItem,
  QuoteItemErrors,
  QuoteLine,
  QuoteValidationErrors,
} from '../types'

function amount(raw: string): Decimal {
  return tryParseDecimal(raw) ?? ZERO
}

export function calculateQuote(quote: Quote): QuoteCalculation {
  const lines: QuoteLine[] = []
  let subtotal = ZERO

  for (const item of quote.items.filter(
    (candidate) => Object.keys(validateLine(candidate)).length === 0,
  )) {
    const unitPrice = amount(item.unitPrice)
    const quantity = amount(item.quantity)
    const discountPercent = amount(item.discountPercent)
    const factor = ONE.minus(discountPercent.div(HUNDRED))
    const lineSubtotal = unitPrice
      .times(quantity)
      .times(factor.isNegative() ? ZERO : factor)

    lines.push({
      id: item.id,
      description: item.description,
      quantity: quantity.toNumber(),
      unitPrice,
      lineSubtotal,
    })
    subtotal = subtotal.plus(lineSubtotal)
  }

  const requestedDiscount =
    quote.discountMode === 'percent'
      ? subtotal.times(amount(quote.globalDiscount).div(HUNDRED))
      : amount(quote.globalDiscount)
  const positiveDiscount = requestedDiscount.isNegative() ? ZERO : requestedDiscount
  const discountAmount = positiveDiscount.gt(subtotal) ? subtotal : positiveDiscount

  const rawTransport = amount(quote.transport)
  const transport = rawTransport.isNegative() ? ZERO : rawTransport
  const total = subtotal.minus(discountAmount).plus(transport)

  return {
    lines,
    subtotal,
    discountAmount,
    transport,
    total,
    currency: quote.currency,
    itemCount: lines.length,
  }
}

export function validateQuote(quote: Quote): QuoteValidationErrors {
  const errors: QuoteValidationErrors = { items: {} }

  if (!quote.seller.businessName.trim()) {
    errors.seller = 'Escribe el nombre del negocio.'
  }

  // `usdRate` solo se usa al convertir productos de otra sesión: no bloquea la cotización.

  const globalDiscount = tryParseDecimal(quote.globalDiscount)
  if (!globalDiscount || globalDiscount.isNegative()) {
    errors.globalDiscount = 'El descuento no puede ser negativo.'
  }

  const transport = tryParseDecimal(quote.transport)
  if (!transport || transport.isNegative()) {
    errors.transport = 'El transporte no puede ser negativo.'
  }

  for (const item of quote.items) {
    const itemErrors = validateLine(item)
    if (Object.keys(itemErrors).length > 0) errors.items[item.id] = itemErrors
  }

  return errors
}

/** Validación de una línea, compartida por el cálculo y el formulario. */
export function validateLine(item: QuoteItem): QuoteItemErrors {
  const errors: QuoteItemErrors = {}
  const quantity = tryParseDecimal(item.quantity)
  const unitPrice = tryParseDecimal(item.unitPrice)
  const discountPercent = tryParseDecimal(item.discountPercent)

  if (!item.description.trim()) {
    errors.description = 'Describe el producto.'
  }
  if (!quantity || !quantity.isInteger() || quantity.lt(ONE)) {
    errors.quantity = 'La cantidad debe ser un entero mayor que cero.'
  }
  if (!unitPrice || unitPrice.isNegative()) {
    errors.unitPrice = 'Introduce un precio válido.'
  }
  if (!discountPercent || discountPercent.isNegative() || discountPercent.gt(HUNDRED)) {
    errors.discountPercent = 'El descuento debe estar entre 0 y 100 %.'
  }

  return errors
}

/** Precio al añadir un producto de otra moneda a una cotización. */
export function priceForQuote(product: ReusableProduct, quote: Quote): string | null {
  if (product.currency === quote.currency) return product.salePrice

  const salePriceUsd = tryParseDecimal(product.salePriceUsd)
  if (!salePriceUsd) return null

  const usdRate = tryParseDecimal(quote.usdRate)
  if (!usdRate || !usdRate.gt(0)) return null

  return salePriceUsd.times(usdRate).toFixed(2)
}
