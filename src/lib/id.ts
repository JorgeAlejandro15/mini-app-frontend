/**
 * Genera un identificador único usando siempre una fuente criptográfica.
 *
 * `crypto.randomUUID()` solo existe en contextos seguros (https o localhost),
 * así que al abrir la miniApp desde el móvil por `http://IP:5173` se usa
 * `getRandomValues()`, que sí está disponible en http. Si no hay ninguna de las
 * dos APIs, falla en vez de degradar la entropía.
 */
export function createId(): string {
  const webCrypto = typeof crypto === 'undefined' ? undefined : crypto
  if (typeof webCrypto?.randomUUID === 'function') return webCrypto.randomUUID()
  if (typeof webCrypto?.getRandomValues !== 'function') {
    throw new Error('crypto.getRandomValues no está disponible en este navegador.')
  }

  const bytes = new Uint8Array(16)
  webCrypto.getRandomValues(bytes)

  // Versión 4 y bits de variante RFC 4122, mismo formato que randomUUID().
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}
