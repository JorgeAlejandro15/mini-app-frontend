import {
  bytesToBase64Url,
  base64UrlToBytes,
  type DeliveryMeta,
} from './contracts'
import { toArrayBuffer } from '../download'

const IV_BYTES = 12
const TAG_BITS = 128
const encoder = new TextEncoder()

export interface EncryptedDelivery {
  ciphertext: Uint8Array
  key: string
  iv: string
}

function additionalData(meta: DeliveryMeta): ArrayBuffer {
  return toArrayBuffer(encoder.encode(`${meta.name}\u0000${meta.type}`))
}

export async function encryptBytes(
  bytes: Uint8Array,
  meta: DeliveryMeta,
): Promise<EncryptedDelivery> {
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt'],
  )
  const rawKey = new Uint8Array(await crypto.subtle.exportKey('raw', key))
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv: toArrayBuffer(iv),
        additionalData: additionalData(meta),
        tagLength: TAG_BITS,
      },
      key,
      toArrayBuffer(bytes),
    ),
  )

  return { ciphertext, key: bytesToBase64Url(rawKey), iv: bytesToBase64Url(iv) }
}

export async function decryptBytes(
  ciphertext: Uint8Array,
  key: string,
  iv: string,
  meta: DeliveryMeta,
): Promise<Uint8Array> {
  const rawKey = base64UrlToBytes(key)
  const rawIv = base64UrlToBytes(iv)
  if (!rawKey || !rawIv || rawKey.length !== 32 || rawIv.length !== IV_BYTES) {
    throw new Error('Clave o IV de entrega inválidos.')
  }

  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(rawKey),
    { name: 'AES-GCM' },
    false,
    ['decrypt'],
  )
  const plain = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: toArrayBuffer(rawIv),
      additionalData: additionalData(meta),
      tagLength: TAG_BITS,
    },
    cryptoKey,
    toArrayBuffer(ciphertext),
  )
  return new Uint8Array(plain)
}
