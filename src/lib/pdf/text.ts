import type { PDFFont } from 'pdf-lib'

const TYPOGRAPHIC = new Set(['€', '–', '—', '“', '”', '‘', '’', '…'])

/** Deja solo caracteres que Helvetica con codificación WinAnsi puede dibujar. */
export function pdfSafeText(text: string): string {
  let result = ''
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0
    if (TYPOGRAPHIC.has(character)) {
      result += character
    } else if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) {
      result += character
    }
  }
  return result
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = pdfSafeText(text).split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate
      continue
    }
    if (current) lines.push(current)

    if (font.widthOfTextAtSize(word, size) <= maxWidth) {
      current = word
      continue
    }

    let chunk = ''
    for (const character of word) {
      if (chunk && font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
        lines.push(chunk)
        chunk = character
      } else {
        chunk += character
      }
    }
    current = chunk
  }

  if (current) lines.push(current)
  return lines
}

/** Como `wrapText`, pero respeta un máximo de líneas recortando con elipsis. */
export function fitText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
  maxLines: number,
): string[] {
  if (maxLines <= 0) return []
  const lines = wrapText(text, font, size, maxWidth)
  if (lines.length <= maxLines) return lines

  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1]
  while (last.length > 0 && font.widthOfTextAtSize(`${last}…`, size) > maxWidth) {
    last = last.slice(0, -1)
  }
  kept[maxLines - 1] = `${last}…`
  return kept
}

export { wrapText }
