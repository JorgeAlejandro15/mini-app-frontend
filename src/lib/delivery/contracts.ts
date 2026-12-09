/** Límite del ciphertext: nunca supera el body limit global del backend. */
export const MAX_DELIVERY_BYTES = 5 * 1024 * 1024
/** AES-GCM añade el tag al ciphertext que se sube (el IV viaja aparte). */
export const DELIVERY_TAG_BYTES = 16
export const MAX_DELIVERY_PLAINTEXT_BYTES = MAX_DELIVERY_BYTES - DELIVERY_TAG_BYTES
/** `QvaPay.openLink` acepta URLs de hasta 2048 caracteres. */
export const MAX_VIEWER_URL = 2048
export const DELIVERY_ID_PATTERN = /^[A-Za-z0-9_-]{22}$/
export const DELIVERY_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/
export const DELIVERY_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/
export const DELIVERY_IV_PATTERN = /^[A-Za-z0-9_-]{16}$/
export const MAX_FILE_NAME_LENGTH = 120

export const ALLOWED_DELIVERY_TYPES = [
  'application/pdf',
  'image/png',
  'image/svg+xml',
  'application/json',
] as const

export type DeliveryType = (typeof ALLOWED_DELIVERY_TYPES)[number]

export interface DeliveryMeta {
  name: string
  type: DeliveryType
}

export function isDeliveryType(value: string): value is DeliveryType {
  return (ALLOWED_DELIVERY_TYPES as readonly string[]).includes(value)
}

/** Evita rutas y caracteres de control en el nombre de descarga. */
export function safeFileName(raw: string): string {
  const base = raw.split(/[\\/]/).pop() ?? ''
  const cleaned = Array.from(base, (char) => {
    const code = char.codePointAt(0) ?? 0
    if (/\p{Cf}/u.test(char)) return ''
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) return '-'
    return char
  })
    .join('')
    .trim()
  if (cleaned === '' || cleaned === '.' || cleaned === '..') return 'archivo'
  if (cleaned.length <= MAX_FILE_NAME_LENGTH) return cleaned

  const dot = cleaned.lastIndexOf('.')
  const extensionLength = dot > 0 ? cleaned.length - dot : 0
  if (extensionLength > 0 && extensionLength <= 12) {
    return (
      cleaned.slice(0, MAX_FILE_NAME_LENGTH - extensionLength) +
      cleaned.slice(dot)
    )
  }
  return cleaned.slice(0, MAX_FILE_NAME_LENGTH)
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function base64UrlToBytes(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]*$/.test(value) || value.length % 4 === 1) return null
  const padded =
    value.replace(/-/g, '+').replace(/_/g, '/') +
    '='.repeat((4 - (value.length % 4)) % 4)
  try {
    const binary = atob(padded)
    return Uint8Array.from(binary, (char) => char.charCodeAt(0))
  } catch {
    return null
  }
}
