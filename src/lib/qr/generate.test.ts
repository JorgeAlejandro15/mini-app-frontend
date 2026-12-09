import { describe, expect, it } from 'vitest'
import jsQR from 'jsqr'
import { PNG } from 'pngjs'
import { generateQrPng, generateQrSvg } from './generate'

describe('generateQrPng', () => {
  it('el PNG se decodifica y contiene exactamente la URL pública', async () => {
    const url = `http://localhost:5173/catalogo/${'A'.repeat(22)}`
    const png = await generateQrPng(url)

    expect(Array.from(png.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
    const image = PNG.sync.read(Buffer.from(png))
    const decoded = jsQR(new Uint8ClampedArray(image.data), image.width, image.height)
    expect(decoded?.data).toBe(url)
  })
})

describe('generateQrSvg', () => {
  it('el SVG contiene un documento SVG', async () => {
    const svg = await generateQrSvg('https://example.com/catalogo/abc')
    expect(svg).toContain('<svg')
  })
})
