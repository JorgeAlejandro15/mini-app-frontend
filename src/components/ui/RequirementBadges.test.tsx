// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Field } from './Field'
import { SelectField } from './SelectField'
import { TextareaField } from './TextareaField'

afterEach(cleanup)

describe('etiquetas de requisito', () => {
  it('no etiqueta los campos opcionales', () => {
    render(
      <Field label="Tu nombre" value="" onValueChange={vi.fn()} requirement="optional" />,
    )
    expect(screen.queryByText('Opcional')).toBeNull()
  })

  it('mantiene «Obligatorio» con 12 px en los tres tipos de campo', () => {
    const { container } = render(
      <>
        <Field label="Negocio" value="" onValueChange={vi.fn()} requirement="required" />
        <SelectField
          label="Moneda"
          value="CUP"
          options={[{ value: 'CUP', label: 'CUP' }]}
          onChange={vi.fn()}
          requirement="required"
        />
        <TextareaField
          label="Condiciones"
          value=""
          onValueChange={vi.fn()}
          requirement="required"
        />
      </>,
    )

    expect(screen.getAllByText('Obligatorio')).toHaveLength(3)
    expect(container.querySelectorAll('.text-\\[10px\\]')).toHaveLength(0)
  })

  it('acepta teclados de teléfono y correo en Field', () => {
    render(
      <>
        <Field label="Teléfono" value="" onValueChange={vi.fn()} inputMode="tel" autoComplete="tel" />
        <Field label="Correo" value="" onValueChange={vi.fn()} inputMode="email" autoComplete="email" />
      </>,
    )

    expect((screen.getByLabelText('Teléfono') as HTMLInputElement).inputMode).toBe('tel')
    expect((screen.getByLabelText('Teléfono') as HTMLInputElement).autocomplete).toBe('tel')
    expect((screen.getByLabelText('Correo') as HTMLInputElement).inputMode).toBe('email')
  })
})
