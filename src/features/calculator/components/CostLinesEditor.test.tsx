// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { CostLinesEditor } from './CostLinesEditor'

const HINT = 'Lo que compras para fabricar una unidad.'

function renderEditor() {
  return render(
    <CostLinesEditor
      title="Materiales"
      list="materials"
      lines={[]}
      errors={{}}
      hint={HINT}
      addLabel="Añadir material"
      onChange={() => {}}
      onAdd={() => {}}
      onRemove={() => {}}
      onTouch={() => {}}
    />,
  )
}

afterEach(cleanup)

describe('CostLinesEditor', () => {
  it('no deja un botón interactivo dentro del summary que pliega la sección', () => {
    renderEditor()
    expect(document.querySelector('summary button')).toBeNull()
  })

  it('muestra el hint una sola vez', async () => {
    const user = userEvent.setup()
    renderEditor()
    const button = screen.queryByRole('button', { name: 'Explicar materiales' })
    if (button) await user.click(button)
    expect(screen.getAllByText(HINT)).toHaveLength(1)
  })

  it('separa el título del contador y muestra un chevron de plegado', () => {
    renderEditor()
    const summary = document.querySelector('summary')
    const details = document.querySelector('details')

    expect(summary?.textContent).toContain('Materiales')
    expect(summary?.textContent).toContain('0 de 20')
    expect(summary?.textContent).not.toContain('toca para plegar')
    expect(summary?.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
    expect(details?.className).toContain('group')
    expect(summary?.querySelector('svg')?.getAttribute('class')).toContain('group-open:rotate-180')
  })
})
