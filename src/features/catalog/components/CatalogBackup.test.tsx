// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CatalogBackup } from './CatalogBackup'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function renderBackup(onImportText = vi.fn(), onImportError = vi.fn()) {
  render(
    <CatalogBackup
      canExport
      busy={false}
      onExport={vi.fn()}
      onImportText={onImportText}
      onImportError={onImportError}
    />,
  )
  return {
    input: document.querySelector('input[type="file"]') as HTMLInputElement,
    onImportText,
    onImportError,
  }
}

describe('CatalogBackup', () => {
  it('limpia el input tras una lectura asíncrona para poder reelegir el mismo archivo', async () => {
    let resolveText: (value: string) => void = () => {}
    vi.spyOn(File.prototype, 'text').mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveText = resolve
        }),
    )
    const { input, onImportText } = renderBackup()
    const file = new File(['{}'], 'catalogo.json', { type: 'application/json' })

    fireEvent.change(input, { target: { files: [file] } })
    await act(async () => {
      resolveText('{"catalogo":true}')
    })

    expect(onImportText).toHaveBeenCalledWith('{"catalogo":true}')
    expect(input.value).toBe('')
  })

  it('informa del error al leer el archivo y deja el input listo para reintentar', async () => {
    const { input, onImportText, onImportError } = renderBackup()
    const file = new File(['{}'], 'catalogo.json', { type: 'application/json' })
    Object.defineProperty(file, 'text', {
      value: () => Promise.reject(new Error('archivo ilegible')),
    })
    fireEvent.change(input, { target: { files: [file] } })

    await waitFor(() => {
      expect(onImportError).toHaveBeenCalledWith('No pudimos leer el archivo.')
    })
    expect(onImportText).not.toHaveBeenCalled()
    expect(input.value).toBe('')
    expect(screen.getByText('Importar JSON')).toBeTruthy()
  })
})
