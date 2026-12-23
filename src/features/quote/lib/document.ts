import type { Decimal } from '../../../lib/money/decimal'
import { tryParseDecimal } from '../../../lib/money/decimal'
import type { Quote, QuoteCalculation } from '../types'

export interface QuoteTotalRow {
  label: string
  value: Decimal
}

function lines(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean)
}

/** Nombre del negocio del canal: cada superficie elige su propio fallback. */
export function businessName(quote: Quote, fallback: string): string {
  return quote.seller.businessName.trim() || fallback
}

export function sellerLines(quote: Quote): string[] {
  return lines([quote.seller.name, quote.seller.address, quote.seller.phone, quote.seller.email])
}

export function clientLines(quote: Quote): string[] {
  return lines([
    quote.client.company,
    quote.client.name,
    quote.client.address,
    quote.client.phone,
    quote.client.email,
  ])
}

/** Líneas de cliente para el PDF: encabezado, dirección, teléfono y correo, como los datos del negocio. */
export function clientPdfLines(quote: Quote): string[] {
  return lines([
    clientHeading(quote),
    quote.client.address,
    quote.client.phone,
    quote.client.email,
  ])
}

/** Empresa y nombre, en el orden que usa el PDF; dirección y correo van aparte. */
export function clientHeading(quote: Quote): string {
  return [quote.client.company, quote.client.name].map((value) => value.trim()).filter(Boolean).join(' · ')
}

export function cleanConditions(quote: Quote): string {
  return quote.conditions.trim()
}

/** Filas que deben imprimir todos los canales; un cero no parece un cargo. */
export function quoteRows(calculation: QuoteCalculation): QuoteTotalRow[] {
  const rows: QuoteTotalRow[] = [{ label: 'Subtotal', value: calculation.subtotal }]
  if (calculation.discountAmount.gt(0)) {
    rows.push({ label: 'Descuento', value: calculation.discountAmount })
  }
  if (calculation.transport.gt(0)) {
    rows.push({ label: 'Transporte', value: calculation.transport })
  }
  rows.push({ label: 'Total', value: calculation.total })
  return rows
}

/** `1 USD equivale a X [moneda]`: solo ofrecer la conversión con tasa positiva. */
export function canIncludeUsd(quote: Quote): boolean {
  return quote.currency !== 'USD' && Boolean(tryParseDecimal(quote.usdRate)?.gt(0))
}

export function usdEquivalent(quote: Quote, calculation: QuoteCalculation): Decimal | null {
  const rate = tryParseDecimal(quote.usdRate)
  if (!canIncludeUsd(quote) || !rate) return null
  return calculation.total.div(rate)
}
