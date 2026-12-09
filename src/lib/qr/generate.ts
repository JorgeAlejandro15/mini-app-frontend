import { toDataURL, toString as qrToString } from 'qrcode'

const OPTIONS = {
  errorCorrectionLevel: 'M' as const,
  margin: 2,
  color: { dark: '#000000', light: '#ffffff' },
}

export async function generateQrPng(url: string): Promise<Uint8Array> {
  const dataUrl = await toDataURL(url, { ...OPTIONS, width: 1024, type: 'image/png' })
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
  const binary = atob(base64)
  return Uint8Array.from(binary, (character) => character.charCodeAt(0))
}

export async function generateQrSvg(url: string): Promise<string> {
  return qrToString(url, { ...OPTIONS, width: 1024, type: 'svg' })
}
