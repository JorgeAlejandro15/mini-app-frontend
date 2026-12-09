import type { Quote } from '../types'

let draft: Quote | null = null

/** Borrador solo en memoria de sesión: navegar entre herramientas no guarda datos en disco. */
export function getQuoteDraft(): Quote | null {
  return draft
}

export function setQuoteDraft(quote: Quote): void {
  draft = quote
}

export function clearQuoteDraft(): void {
  draft = null
}
