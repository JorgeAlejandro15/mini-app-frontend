import { describe, expect, it } from 'vitest'
import { CATALOG_IMAGE_MAX_BYTES } from '../constants'
import { compressImage, fitWithin, imageByteLength, imageMime, isCatalogImage } from './image'

// 2.048.002 caracteres + '=' => floor(2048003 * 3 / 4) - 1 = 1.536.001 bytes
const oversizedImage = `data:image/png;base64,${'A'.repeat(2_048_002)}=`

describe('imageByteLength', () => {
  it('calcula los bytes decodificados de un data URL', () => {
    expect(imageByteLength('data:image/png;base64,AAAA')).toBe(3)
    expect(imageByteLength('data:image/png;base64,AA==')).toBe(1)
    expect(imageByteLength('data:image/png;base64,AAA=')).toBe(2)
  })

  it('devuelve null si no es un data URL', () => {
    expect(imageByteLength('https://example.com/foto.png')).toBeNull()
  })
})

describe('isCatalogImage', () => {
  it('acepta solo JPEG, PNG y WebP en base64', () => {
    expect(isCatalogImage('data:image/jpeg;base64,AAAA')).toBe(true)
    expect(isCatalogImage('data:image/png;base64,AAAA')).toBe(true)
    expect(isCatalogImage('data:image/webp;base64,AAAA')).toBe(true)
  })

  it('rechaza URLs, otros formatos y base64 malformado', () => {
    expect(isCatalogImage('https://example.com/foto.png')).toBe(false)
    expect(isCatalogImage('data:image/svg+xml;base64,AAAA')).toBe(false)
    expect(isCatalogImage('data:image/gif;base64,AAAA')).toBe(false)
    expect(isCatalogImage('data:image/png;base64,***')).toBe(false)
    expect(isCatalogImage(undefined)).toBe(false)
  })

  it('rechaza una imagen de más de 1,5 MB', () => {
    expect(imageByteLength(oversizedImage)).toBe(CATALOG_IMAGE_MAX_BYTES + 1)
    expect(isCatalogImage(oversizedImage)).toBe(false)
  })
})

describe('imageMime', () => {
  it('devuelve el MIME de los formatos aceptados y null para el resto', () => {
    expect(imageMime('data:image/jpeg;base64,AAAA')).toBe('image/jpeg')
    expect(imageMime('data:image/png;base64,AAAA')).toBe('image/png')
    expect(imageMime('data:image/webp;base64,AAAA')).toBe('image/webp')
    expect(imageMime('data:image/gif;base64,AAAA')).toBeNull()
    expect(imageMime(undefined)).toBeNull()
  })
})

describe('fitWithin', () => {
  it('ajusta dentro del máximo conservando la proporción', () => {
    expect(fitWithin(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 })
    expect(fitWithin(500, 800, 1000)).toEqual({ width: 500, height: 800 })
    expect(fitWithin(1, 10000, 1000)).toEqual({ width: 1, height: 1000 })
  })
})

describe('compressImage', () => {
  it('rechaza tipos no permitidos antes de tocar el canvas', async () => {
    await expect(compressImage({ type: 'image/gif' } as File)).rejects.toThrow(
      'Usa una foto JPEG, PNG o WebP.',
    )
  })
})
