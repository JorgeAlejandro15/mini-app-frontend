// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CatalogScreen } from './CatalogScreen'
import {
  getCatalogDraft,
  resetCatalogDraft,
  updateCatalog,
  updateCatalogProduct,
} from '../lib/draftStore'
import { resetPublishedCatalog } from '../lib/publishedStore'
import {
  configurePermissionStorage,
  resetPermissionStore,
  storeValidatedPermission,
} from '../../../lib/permissions/store'
import { memoryPermissionStorage } from '../../../lib/permissions/storage'
import type { Product } from '../../../lib/api/types'

const catalogProduct: Product = {
  id: 'catalog-30d',
  name: 'Catálogo 30 días',
  description: '',
  priceCents: 99,
  price: '0.99',
  currency: 'USD',
  grants: [
    {
      type: 'catalog:publish',
      days: 30,
      ttlMinutes: 10080,
      publishBeforeDays: 7,
    },
  ],
}

const mocks = vi.hoisted(() => ({
  imageResolvers: [] as Array<(value: string) => void>,
  publishResolve: undefined as undefined | ((value: unknown) => void),
  publishReject: undefined as undefined | ((reason?: unknown) => void),
  publishCalls: [] as unknown[][],
  productsFail: false,
  productsCalls: 0,
  productsList: [] as Product[],
  deliverText: vi.fn(),
}))

vi.mock('../../../lib/delivery/deliver', () => ({
  deliverText: mocks.deliverText,
}))

vi.mock('../../../lib/api/products', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/api/products')>()
  return {
    ...actual,
    fetchProducts: vi.fn(async () => {
      mocks.productsCalls += 1
      if (mocks.productsFail) throw new Error('red caída')
      return mocks.productsList
    }),
  }
})

vi.mock('../../../components/payments/PurchaseSheet', () => ({
  PurchaseSheet: ({
    open,
    onPurchased,
  }: {
    open: boolean
    onPurchased: () => void
  }) => (open ? <button onClick={onPurchased}>Aprobar compra</button> : null),
}))

vi.mock('../lib/image', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/image')>()
  return {
    ...actual,
    compressImage: vi.fn(
      () =>
        new Promise<string>((resolve) => {
          mocks.imageResolvers.push(resolve)
        }),
    ),
  }
})

vi.mock('../../../lib/api/catalogs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../lib/api/catalogs')>()
  return {
    ...actual,
    publishCatalog: vi.fn((token: string, payload: unknown) => {
      mocks.publishCalls.push([token, payload])
      return new Promise((resolve, reject) => {
        mocks.publishResolve = resolve
        mocks.publishReject = reject
      })
    }),
  }
})

function grantCatalog(): void {
  configurePermissionStorage(memoryPermissionStorage())
  resetPermissionStore()
  storeValidatedPermission({
    token: 'token-de-prueba',
    verified: {
      orderId: 'orden-1',
      productId: 'catalog-30d',
      permissionExpiresAt: '2099-01-01T00:00:00.000Z',
      grants: [
        {
          type: 'catalog:publish',
          days: 30,
          expiresAt: '2099-01-01T00:00:00.000Z',
        },
      ],
    },
  })
}

function validDraft(): void {
  resetCatalogDraft()
  updateCatalog({ businessName: 'Taller Sur' })
  const id = getCatalogDraft().products[0].id
  updateCatalogProduct(id, { name: 'Camisa', price: '10.00' })
}

afterEach(() => {
  cleanup()
})

beforeEach(() => {
  mocks.imageResolvers = []
  mocks.publishResolve = undefined
  mocks.publishReject = undefined
  mocks.publishCalls = []
  mocks.productsFail = false
  mocks.productsCalls = 0
  mocks.productsList = []
  mocks.deliverText.mockReset()
  mocks.deliverText.mockResolvedValue('downloaded')
  resetCatalogDraft()
  resetPublishedCatalog()
  configurePermissionStorage(memoryPermissionStorage())
  resetPermissionStore()
  // Sin un permiso cargado, `status === 'checking'` gana a `compressing` en la acción.
  storeValidatedPermission({
    token: 'otro-token',
    verified: {
      orderId: 'orden-calculadora',
      productId: 'calculator',
      permissionExpiresAt: '2099-01-01T00:00:00.000Z',
      grants: [
        { type: 'calculator:session', expiresAt: '2099-01-01T00:00:00.000Z' },
      ],
    },
  })
})

describe('CatalogScreen: concurrencia', () => {
  it('aplica solo la última foto cuando se comprimen dos para el mismo producto', async () => {
    render(<CatalogScreen />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    const productId = getCatalogDraft().products[0].id

    fireEvent.change(input, {
      target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] },
    })
    fireEvent.change(input, {
      target: { files: [new File(['b'], 'b.jpg', { type: 'image/jpeg' })] },
    })
    expect(mocks.imageResolvers).toHaveLength(2)

    await act(async () => {
      mocks.imageResolvers[1]('data:image/jpeg;base64,AAAA')
      mocks.imageResolvers[0]('data:image/jpeg;base64,QQQQ')
    })

    await waitFor(() => {
      expect(getCatalogDraft().products.find((item) => item.id === productId)?.image).toBe(
        'data:image/jpeg;base64,AAAA',
      )
    })
  })

  it('mantiene la acción ocupada hasta que termina la última compresión del producto', async () => {
    render(<CatalogScreen />)
    const input = document.querySelector('input[type="file"]') as HTMLInputElement

    fireEvent.change(input, {
      target: { files: [new File(['a'], 'a.jpg', { type: 'image/jpeg' })] },
    })
    fireEvent.change(input, {
      target: { files: [new File(['b'], 'b.jpg', { type: 'image/jpeg' })] },
    })

    await act(async () => {
      mocks.imageResolvers[0]('data:image/jpeg;base64,AAAA')
    })

    expect(screen.getByRole('button', { name: 'Comprimiendo foto…' })).toBeTruthy()

    await act(async () => {
      mocks.imageResolvers[1]('data:image/jpeg;base64,BBBB')
    })

    expect(screen.getByRole('button', { name: 'Completa el catálogo' })).toBeTruthy()
  })

  it('congela el editor mientras la publicación está en curso', async () => {
    grantCatalog()
    validDraft()
    render(<CatalogScreen />)

    const publish = screen.getByRole('button', { name: 'Publicar catálogo (30 días)' })
    await act(async () => {
      fireEvent.click(publish)
    })

    expect(mocks.publishCalls).toHaveLength(1)
    const businessName = screen.getByLabelText(/Nombre del negocio/) as HTMLInputElement
    expect(businessName.matches(':disabled')).toBe(true)
  })
})

describe('CatalogScreen: respaldo', () => {
  it('confirma el respaldo solo cuando termina la entrega', async () => {
    validDraft()
    mocks.deliverText.mockResolvedValue('opened')
    render(<CatalogScreen />)

    fireEvent.click(screen.getByRole('button', { name: 'Exportar JSON' }))

    expect(await screen.findByText('Respaldo listo en tu navegador.')).toBeTruthy()
    expect(mocks.deliverText).toHaveBeenCalledWith(
      expect.any(String),
      'catalogo-borrador.json',
      'application/json',
    )
  })

  it('no confirma el respaldo si la entrega falla', async () => {
    validDraft()
    mocks.deliverText.mockRejectedValue(new Error('sin red'))
    render(<CatalogScreen />)

    fireEvent.click(screen.getByRole('button', { name: 'Exportar JSON' }))

    expect(
      await screen.findByText('No pudimos entregar el archivo. Inténtalo de nuevo.'),
    ).toBeTruthy()
    expect(screen.queryByText('Respaldo descargado.')).toBeNull()
  })
})

describe('CatalogScreen: validación', () => {
  it('no muestra el error del nombre antes de que el usuario toque el campo', () => {
    render(<CatalogScreen />)
    expect(
      screen.queryByText('Escribe el nombre del negocio (máximo 120 caracteres).'),
    ).toBeNull()
  })

  it('muestra el error del nombre junto al campo y no duplicado en la barra', () => {
    render(<CatalogScreen />)
    const input = screen.getByLabelText(/Nombre del negocio/) as HTMLInputElement
    fireEvent.change(input, { target: { value: ' ' } })

    const errors = screen.getAllByText('Escribe el nombre del negocio (máximo 120 caracteres).')
    expect(errors).toHaveLength(1)
    expect(input.parentElement?.parentElement?.contains(errors[0])).toBe(true)
  })

  it('descarta un código de moneda que no pertenece al catálogo', () => {
    render(<CatalogScreen />)
    const select = screen.getByLabelText('Moneda') as HTMLSelectElement
    expect(select.value).toBe('CUP')

    fireEvent.change(select, { target: { value: 'XXX' } })

    expect(getCatalogDraft().currency).toBe('CUP')
  })
})

describe('CatalogScreen: recuperación de la publicación', () => {
  it('ofrece reintentar cuando el fallo de publicación es recuperable', async () => {
    grantCatalog()
    validDraft()
    render(<CatalogScreen />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Publicar catálogo (30 días)' }))
    })
    await act(async () => {
      mocks.publishReject?.({ code: 'NETWORK', message: 'Sin conexión con el servidor' })
    })

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar publicación' }))
    })

    expect(mocks.publishCalls).toHaveLength(2)
  })

  it('limpia el error de publicación al confirmar una recompra', async () => {
    mocks.productsList = [catalogProduct]
    grantCatalog()
    validDraft()
    render(<CatalogScreen />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Publicar catálogo (30 días)' }))
    })
    await act(async () => {
      mocks.publishReject?.({ code: 'PERMISSION_INVALID', message: 'Permiso inválido' })
    })

    const failureMessage = 'El permiso no es válido. Compra uno nuevo para publicar.'
    expect(screen.getByText(failureMessage)).toBeTruthy()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Comprar publicación' }))
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Aprobar compra' }))
    })

    expect(screen.queryByText(failureMessage)).toBeNull()
    expect(screen.getByText('Pago confirmado. Ya puedes publicar.')).toBeTruthy()
  })

  it('retira el aviso del catálogo anterior en cuanto se edita el nuevo', async () => {
    grantCatalog()
    validDraft()
    render(<CatalogScreen />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Publicar catálogo (30 días)' }))
    })
    await act(async () => {
      mocks.publishResolve?.({
        slug: 'a'.repeat(22),
        publicUrl: 'https://ejemplo.test/catalogo/' + 'a'.repeat(22),
        expiresAt: '2099-01-01T00:00:00.000Z',
      })
    })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Crear otro catálogo' }))
    })

    expect(
      screen.getByText('El catálogo anterior sigue público hasta su caducidad.'),
    ).toBeTruthy()

    const input = screen.getByLabelText(/Nombre del negocio/) as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Taller Norte' } })

    expect(
      screen.queryByText('El catálogo anterior sigue público hasta su caducidad.'),
    ).toBeNull()
  })
})

describe('CatalogScreen: precios', () => {
  it('explica el fallo de carga y permite reintentar', async () => {
    mocks.productsFail = true
    render(<CatalogScreen />)

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('No pudimos cargar los precios.')

    mocks.productsFail = false
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    })

    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(mocks.productsCalls).toBe(2)
  })
})

describe('CatalogScreen: accesibilidad', () => {
  it('usa una sola parada de Tab y mueve el foco con las flechas entre pestañas', () => {
    render(<CatalogScreen />)
    const edit = screen.getByRole('tab', { name: 'Editar' })
    const preview = screen.getByRole('tab', { name: 'Vista previa' })

    expect(edit.tabIndex).toBe(0)
    expect(preview.tabIndex).toBe(-1)

    edit.focus()
    fireEvent.keyDown(edit, { key: 'ArrowRight' })

    expect(preview.getAttribute('aria-selected')).toBe('true')
    expect(document.activeElement).toBe(preview)
  })

  it('mantiene ambos paneles en el DOM para que aria-controls apunte a un elemento real', () => {
    render(<CatalogScreen />)
    expect(document.getElementById('catalog-panel-edit')).not.toBeNull()
    expect(document.getElementById('catalog-panel-preview')).not.toBeNull()
  })

  it('anuncia el error de publicación con role=alert', async () => {
    grantCatalog()
    validDraft()
    render(<CatalogScreen />)

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Publicar catálogo (30 días)' }))
    })
    await act(async () => {
      mocks.publishReject?.({ code: 'NETWORK', message: 'Sin conexión con el servidor' })
    })

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('No pudimos confirmar la publicación')
  })
})
