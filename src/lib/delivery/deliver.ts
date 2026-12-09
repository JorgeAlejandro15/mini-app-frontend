import { uploadDelivery } from '../api/deliveries'
import { downloadBytes, downloadText } from '../download'
import { getQvaPay } from '../qvapay/sdk'
import {
  MAX_DELIVERY_PLAINTEXT_BYTES,
  MAX_VIEWER_URL,
  safeFileName,
  type DeliveryType,
} from './contracts'
import { encryptBytes } from './crypto'
import { DeliveryError } from './errors'

export type DeliveryOutcome = 'downloaded' | 'opened'

interface ViewerLink {
  id: string
  token: string
  key: string
  iv: string
  name: string
  type: DeliveryType
}

function viewerBaseUrl(): string {
  const configured = import.meta.env.VITE_VIEWER_URL
  if (typeof configured === 'string' && configured.trim()) return configured.trim()
  return `${window.location.origin}/viewer.html`
}

export function buildViewerUrl(link: ViewerLink): string {
  const params = new URLSearchParams({
    i: link.id,
    t: link.token,
    k: link.key,
    v: link.iv,
    n: link.name,
    m: link.type,
  })
  const url = `${viewerBaseUrl().split('#')[0]}#${params.toString()}`
  if (url.length > MAX_VIEWER_URL) {
    throw new DeliveryError(
      'LINK_TOO_LONG',
      'El enlace de descarga es demasiado largo. Reduce el nombre del archivo.',
    )
  }
  return url
}

/**
 * Dentro de QvaPay el sandbox no permite descargas: el archivo se cifra, se
 * sube como ciphertext efímero y se abre el visor en el navegador del sistema.
 * Fuera de QvaPay se conserva la descarga directa con blob.
 */
export async function deliverBytes(
  bytes: Uint8Array,
  filename: string,
  type: DeliveryType,
): Promise<DeliveryOutcome> {
  if (bytes.length > MAX_DELIVERY_PLAINTEXT_BYTES) {
    throw new DeliveryError(
      'FILE_TOO_LARGE',
      'El archivo supera el tamaño máximo de 5 MB. Reduce las fotos o el contenido.',
    )
  }

  const name = safeFileName(filename)
  const sdk = getQvaPay()
  if (!sdk) {
    downloadBytes(bytes, name, type)
    return 'downloaded'
  }

  if (typeof sdk.openLink !== 'function') {
    throw new DeliveryError(
      'OPEN_LINK_UNAVAILABLE',
      'Esta versión de QvaPay no permite abrir descargas. Actualiza la app.',
    )
  }

  const encrypted = await encryptBytes(bytes, { name, type })
  const receipt = await uploadDelivery(encrypted.ciphertext)
  const url = buildViewerUrl({
    id: receipt.id,
    token: receipt.token,
    key: encrypted.key,
    iv: encrypted.iv,
    name,
    type,
  })
  await sdk.openLink(url)
  return 'opened'
}

export async function deliverText(
  text: string,
  filename: string,
  type: DeliveryType,
): Promise<DeliveryOutcome> {
  if (!getQvaPay()) {
    downloadText(text, safeFileName(filename), type)
    return 'downloaded'
  }
  return deliverBytes(new TextEncoder().encode(text), filename, type)
}
