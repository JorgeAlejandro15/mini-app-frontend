import { CATALOG_WHATSAPP_PATTERN } from '../constants'
import { normalizeWhatsapp } from './catalog'

export function buildCatalogShareLink(publicUrl: string, businessName: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${businessName}: ${publicUrl}`)}`
}

export function catalogWhatsAppLink(
  whatsapp: string,
  businessName: string,
  productName?: string,
): string {
  const normalized = normalizeWhatsapp(whatsapp)
  if (!CATALOG_WHATSAPP_PATTERN.test(normalized)) return ''
  const product = productName?.trim()
  const message = product ? `Hola ${businessName}, me interesa ${product}` : businessName
  return `https://wa.me/${normalized.replace('+', '')}?text=${encodeURIComponent(message)}`
}
