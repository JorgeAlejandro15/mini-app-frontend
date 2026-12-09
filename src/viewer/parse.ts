import {
  DELIVERY_ID_PATTERN,
  DELIVERY_IV_PATTERN,
  DELIVERY_KEY_PATTERN,
  DELIVERY_TOKEN_PATTERN,
  isDeliveryType,
  safeFileName,
  type DeliveryType,
} from '../lib/delivery/contracts'

export interface ViewerPayload {
  id: string
  token: string
  key: string
  iv: string
  name: string
  type: DeliveryType
}

/**
 * El fragmento nunca llega al servidor. Si falta un campo o el tipo no está
 * permitido, el visor no debe descargar nada.
 */
export function parseViewerHash(hash: string): ViewerPayload | null {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash
  const params = new URLSearchParams(raw)

  const id = params.get('i')
  const token = params.get('t')
  const key = params.get('k')
  const iv = params.get('v')
  const name = params.get('n')
  const type = params.get('m')

  if (
    !id ||
    !token ||
    !key ||
    !iv ||
    !name ||
    !type ||
    !DELIVERY_ID_PATTERN.test(id) ||
    !DELIVERY_TOKEN_PATTERN.test(token) ||
    !DELIVERY_KEY_PATTERN.test(key) ||
    !DELIVERY_IV_PATTERN.test(iv) ||
    !isDeliveryType(type)
  ) {
    return null
  }

  return {
    id,
    token,
    key,
    iv,
    name: safeFileName(name),
    type,
  }
}
