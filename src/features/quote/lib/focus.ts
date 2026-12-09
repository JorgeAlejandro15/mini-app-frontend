/** Los campos de un `<details>` cerrado no son visibles: Enter debe saltarlos. */
export function nextQuoteField(fields: HTMLElement[], current: HTMLElement): HTMLElement | undefined {
  const visible = fields.filter((field) => !field.closest('details:not([open])'))
  const index = visible.indexOf(current)
  return index >= 0 ? visible[index + 1] : undefined
}
