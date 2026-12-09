// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ActionBar } from './ActionBar'

describe('ActionBar', () => {
  it('muestra precio, tiempo y acción con estado accesible', async () => {
    const user = userEvent.setup()
    const onButton = vi.fn()
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 125 CUP"
        time="Quedan 34 min"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={onButton}
        status="Informe de Comercio descargado."
      />,
    )
    expect(screen.getByText('Informe de Comercio descargado.').getAttribute('role')).toBe('status')
    expect(screen.getByText('Quedan 34 min')).toBeTruthy()
    const button = screen.getByRole('button', { name: 'Descargar informe PDF' })
    expect(button.getAttribute('aria-busy')).toBeNull()
    await user.click(button)
    expect(onButton).toHaveBeenCalledTimes(1)
  })

  it('muestra el mensaje de fin de sesión completo, sin recortarlo', () => {
    const message = 'La sesión terminó. Tus datos siguen aquí. Reactiva la descarga por 0,19 USD.'
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 125 CUP"
        time="Quedan 12 min"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={vi.fn()}
        status={message}
      />,
    )
    const status = screen.getByText(message)
    expect(status.textContent).toBe(message)
    expect(status.className).not.toContain('truncate')
    expect(status.className).toContain('break-words')
  })

  it('marca aria-busy el botón mientras descarga', () => {
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 125 CUP"
        time="Quedan 34 min"
        buttonLabel="Generando PDF…"
        buttonDisabled
        onButton={vi.fn()}
        busy
      />,
    )
    expect(screen.getByRole('button', { name: 'Generando PDF…' }).getAttribute('aria-busy')).toBe('true')
  })

  it('muestra la etiqueta completa del precio y oculta el tiempo bajo 360 px', () => {
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 142,86 CUP"
        time="35 min por sesión"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={vi.fn()}
      />,
    )

    expect(screen.getByText('Este producto: 142,86 CUP').className).not.toContain('hidden')
    expect(screen.getByText('35 min por sesión').className).toContain('min-[360px]:block')
    expect(screen.queryByText(/^Total:/)).toBeNull()
  })

  it('ofrece deshacer tras eliminar', async () => {
    const user = userEvent.setup()
    const onUndo = vi.fn()
    render(
      <ActionBar
        context="Producción"
        price="Completa los datos para ver el precio."
        time="35 min por sesión"
        buttonLabel="Añade un ítem para empezar"
        buttonDisabled
        onButton={vi.fn()}
        undoLabel="Producto eliminado"
        onUndo={onUndo}
      />,
    )
    await user.click(screen.getByRole('button', { name: /deshacer/i }))
    expect(onUndo).toHaveBeenCalledTimes(1)
  })
})
