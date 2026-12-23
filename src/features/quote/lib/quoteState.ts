import { DEFAULT_PRESET_CONDITIONS } from '../constants'
import type { Quote } from '../types'

/**
 * Cambiar de moneda exige escribir una tasa nueva: reutilizar la anterior
 * daría por válidos precios convertidos con una referencia equivocada.
 */
export function changeCurrency(quote: Quote, currency: Quote['currency']): Quote {
  return { ...quote, currency, usdRate: '' }
}

/** Cualquier cambio (incluido cliente, tasa o transporte) merece aviso al cerrar. */
export function hasQuoteChanges(quote: Quote): boolean {
  return Boolean(
    quote.seller.businessName ||
      quote.seller.name ||
      quote.seller.phone ||
      quote.seller.address ||
      quote.seller.email ||
      quote.client.name ||
      quote.client.company ||
      quote.client.address ||
      quote.client.phone ||
      quote.client.email ||
      quote.conditions ||
      quote.currency !== 'CUP' ||
      quote.discountMode !== 'percent' ||
      quote.usdRate !== '24' ||
      quote.globalDiscount !== '0' ||
      quote.transport !== '0' ||
      quote.items.some(
        (item) =>
          item.description ||
          item.unitPrice ||
          item.quantity !== '1' ||
          item.discountPercent !== '0',
      ),
  )
}

/** El usuario decide cuándo usar el texto sugerido: no se aplica en silencio. */
export function withSuggestedConditions(quote: Quote): Quote {
  return { ...quote, conditions: DEFAULT_PRESET_CONDITIONS.join(' ') }
}
