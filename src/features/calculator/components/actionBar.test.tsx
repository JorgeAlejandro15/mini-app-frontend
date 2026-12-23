// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ActionBar } from './ActionBar'

afterEach(cleanup)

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
        alert={message}
        expired
      />,
    )
    const status = screen.getByText(message)
    expect(status.textContent).toBe(message)
    expect(status.getAttribute('role')).toBe('alert')
    expect(status.className).not.toContain('truncate')
    expect(status.className).toContain('break-words')
  })

  it('da prioridad a la alerta sobre una confirmación y mantiene el contexto y el tiempo', () => {
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 125 CUP"
        time="Quedan 3 min"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={vi.fn()}
        alert="Quedan 3 min. Descarga tu informe PDF."
        status="Producto añadido."
      />,
    )

    expect(screen.getByText('Comercio · Producto 1 · 1 de 20')).toBeTruthy()
    expect(screen.getByText('Quedan 3 min. Descarga tu informe PDF.')).toBeTruthy()
    expect(screen.queryByText('Producto añadido.')).toBeNull()
    expect(screen.getByText('Quedan 3 min').className).not.toContain('hidden')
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

  it('mantiene el error visible aunque haya un aviso de tiempo', () => {
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 125 CUP"
        time="Quedan 3 min"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={vi.fn()}
        alert="Quedan 3 min. Descarga tu informe PDF."
        error="No pudimos entregar el archivo. Inténtalo de nuevo."
      />,
    )

    expect(screen.getByText('No pudimos entregar el archivo. Inténtalo de nuevo.').getAttribute('role')).toBe('alert')
    expect(screen.queryByText('Quedan 3 min. Descarga tu informe PDF.')).toBeNull()
  })

  it('muestra la etiqueta completa del precio y mantiene el tiempo visible', () => {
    render(
      <ActionBar
        context="Comercio · Producto 1 · 1 de 20"
        price="Este producto: 142,86 CUP"
        time="30 min por sesión"
        buttonLabel="Descargar informe PDF"
        buttonDisabled={false}
        onButton={vi.fn()}
      />,
    )

    expect(screen.getByText('Este producto: 142,86 CUP').className).not.toContain('hidden')
    expect(screen.getByText('30 min por sesión').className).not.toContain('hidden')
    expect(screen.getByText('30 min por sesión').getAttribute('aria-live')).toBe('polite')
    expect(screen.queryByText(/^Total:/)).toBeNull()
  })

  it('ofrece deshacer tras eliminar', async () => {
    const user = userEvent.setup()
    const onUndo = vi.fn()
    render(
      <ActionBar
        context="Producción"
        price="Completa los datos para ver el precio."
        time="30 min por sesión"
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
