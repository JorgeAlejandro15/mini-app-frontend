// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ModeTabs } from './ModeTabs'
import { ItemTabs } from './ItemTabs'

describe('navegación de la calculadora', () => {
  it('mueve el foco con flechas en las pestañas de modalidad', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ModeTabs value="commerce" downloaded={[]} onChange={onChange} />)
    const tabs = screen.getAllByRole('tab')
    tabs[0]?.focus()
    await user.keyboard('{ArrowRight}')
    expect(onChange).toHaveBeenCalledWith('production')
  })

  it('mantiene el botón añadir fuera del tablist de ítems', () => {
    render(
      <ItemTabs
        items={[{ id: 'a', name: 'Camisa' }, { id: 'b', name: 'Bolso' }]}
        activeId="a"
        errorIds={['b']}
        noun="Producto"
        tablistLabel="Productos de Comercio"
        addLabel="Añadir producto"
        onSelect={vi.fn()}
        onAdd={vi.fn()}
      />,
    )
    const add = screen.getByRole('button', { name: /añadir/i })
    expect(add.closest('[role="tablist"]')).toBeNull()
    expect(screen.getByRole('tab', { name: /Bolso, tiene errores/ })).toBeTruthy()
  })
})
