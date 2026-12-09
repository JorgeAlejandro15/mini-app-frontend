/** Lleva el foco al chip seleccionado o al botón del estado vacío. */
export function focusItemTarget(activeId: string, empty: boolean): void {
  const target = empty
    ? document.querySelector<HTMLElement>('[data-empty-add="true"]')
    : document.getElementById(`item-tab-${activeId}`)
  target?.focus()
}
