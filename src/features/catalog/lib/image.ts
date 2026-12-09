import {
  CATALOG_IMAGE_MAX_BYTES,
  CATALOG_IMAGE_MAX_DIMENSION,
  CATALOG_IMAGE_TARGET_BYTES,
} from '../constants'

const DATA_URL = /^data:[^;,]+;base64,([A-Za-z0-9+/]+={0,2})$/
const CATALOG_IMAGE = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/

type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp'

/** Bytes decodificados de un data URL base64, con la fórmula del backend. */
export function imageByteLength(dataUrl: string): number | null {
  const match = DATA_URL.exec(dataUrl)
  if (!match) return null
  const encoded = match[1]
  const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0
  return Math.floor((encoded.length * 3) / 4) - padding
}

export function isCatalogImage(value: string | undefined): boolean {
  if (value === undefined) return false
  if (!CATALOG_IMAGE.test(value)) return false
  const bytes = imageByteLength(value)
  return bytes !== null && bytes <= CATALOG_IMAGE_MAX_BYTES
}

export function imageMime(value: string | undefined): ImageMime | null {
  if (value === undefined) return null
  const match = CATALOG_IMAGE.exec(value)
  if (!match) return null
  return `image/${match[1]}` as ImageMime
}

export function fitWithin(
  width: number,
  height: number,
  max: number,
): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const QUALITIES = [0.82, 0.74, 0.66, 0.58, 0.5]

/** Comprime una foto en el navegador y devuelve un data URL JPEG. */
export async function compressImage(file: File): Promise<string> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new Error('Usa una foto JPEG, PNG o WebP.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error('No pudimos leer la foto.')
  }

  try {
    let size = fitWithin(bitmap.width, bitmap.height, CATALOG_IMAGE_MAX_DIMENSION)
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')
    if (!context) throw new Error('No pudimos procesar la foto.')

    let result = ''
    for (const quality of QUALITIES) {
      for (;;) {
        canvas.width = size.width
        canvas.height = size.height
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, size.width, size.height)
        context.drawImage(bitmap, 0, 0, size.width, size.height)
        result = canvas.toDataURL('image/jpeg', quality)
        if ((imageByteLength(result) ?? 0) <= CATALOG_IMAGE_TARGET_BYTES) return result
        if (size.width <= 320 && size.height <= 320) break
        size = {
          width: Math.max(1, Math.round(size.width * 0.85)),
          height: Math.max(1, Math.round(size.height * 0.85)),
        }
      }
    }

    if ((imageByteLength(result) ?? 0) > CATALOG_IMAGE_MAX_BYTES) {
      throw new Error('La foto no se pudo comprimir por debajo de 1,5 MB.')
    }
    return result
  } finally {
    bitmap.close()
  }
}
