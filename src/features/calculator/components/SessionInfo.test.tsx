// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import { SessionInfo } from './SessionInfo'

afterEach(cleanup)

describe('SessionInfo', () => {
  it('no deja aria-controls pendiente y cierra con fuera/Escape/retapa', async () => {
    const user = userEvent.setup()
    render(<SessionInfo />)
    const button = screen.getByRole('button', { name: 'Qué incluye' })

    expect(button.getAttribute('aria-controls')).toBeNull()
    await user.click(button)
    expect(screen.getByRole('tooltip').textContent).toContain('Pago único de 0,19 USD')
    expect(button.getAttribute('aria-controls')).toBe(screen.getByRole('tooltip').id)

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('tooltip')).toBeNull()
    expect(document.activeElement).toBe(button)

    await user.click(button)
    await user.click(document.body)
    expect(screen.queryByRole('tooltip')).toBeNull()
  })

  it('explica que los informes se descargan durante la sesión', async () => {
    const user = userEvent.setup()
    render(<SessionInfo />)
    await user.click(screen.getByRole('button', { name: 'Qué incluye' }))
    expect(screen.getByRole('tooltip').textContent).toBe(
      'Pago único de 0,19 USD: tres modalidades e informes descargables durante los 30 min. Resultados gratis.',
    )
  })
})
