import { describe, expect, it } from 'vitest'
import { ApiError } from '../../../lib/api/client'
import type { EntitlementStatus } from '../../../lib/permissions/types'
import type { Catalog } from '../types'
import {
  catalogPrimaryAction,
  catalogPublishFailure,
  catalogReusableProducts,
} from './publish'

interface ActionInput {
  status: EntitlementStatus
  valid: boolean
  busy: boolean
  compressing: boolean
  days?: number
  hasProducts: boolean
  canBuy: boolean
}

const action = (overrides: Partial<ActionInput> = {}): ActionInput => ({
  status: 'locked',
  valid: true,
  busy: false,
  compressing: false,
  hasProducts: true,
  canBuy: true,
  ...overrides,
})

const catalog = (currency: Catalog['currency'] = 'CUP'): Catalog => ({
  businessName: 'Taller Sur',
  description: '',
  currency,
  contactWhatsapp: '',
  products: [{ id: 'p1', name: 'Camisa', description: '', price: '120,5', category: '' }],
})

describe('catalogPrimaryAction', () => {
  it('comprueba el permiso antes de ofrecer la acción', () => {
    expect(catalogPrimaryAction(action({ status: 'checking' }))).toEqual({
      label: 'Comprobando acceso…',
      disabled: true,
      opensSheet: false,
    })
  })

  it('ofrece comprar cuando no hay permiso', () => {
    expect(catalogPrimaryAction(action())).toEqual({
      label: 'Comprar publicación',
      disabled: false,
      opensSheet: true,
    })
  })

  it('bloquea la compra si el catálogo no es válido', () => {
    expect(catalogPrimaryAction(action({ valid: false }))).toEqual({
      label: 'Completa el catálogo',
      disabled: true,
      opensSheet: false,
    })
  })

  it('bloquea la compra si no hay precios', () => {
    expect(catalogPrimaryAction(action({ canBuy: false }))).toEqual({
      label: 'Precios no disponibles',
      disabled: true,
      opensSheet: false,
    })
  })

  it('bloquea la compra sin productos', () => {
    expect(catalogPrimaryAction(action({ hasProducts: false })).disabled).toBe(true)
  })

  it('muestra el estado ocupado', () => {
    expect(catalogPrimaryAction(action({ busy: true })).label).toBe('Publicando…')
    expect(catalogPrimaryAction(action({ compressing: true })).label).toBe('Comprimiendo foto…')
    expect(catalogPrimaryAction(action({ busy: true })).disabled).toBe(true)
  })

  it('ofrece publicar con el permiso concedido', () => {
    expect(catalogPrimaryAction(action({ status: 'granted', days: 30 }))).toEqual({
      label: 'Publicar catálogo (30 días)',
      disabled: false,
      opensSheet: false,
    })
    expect(catalogPrimaryAction(action({ status: 'granted', days: 30, valid: false })).disabled).toBe(
      true,
    )
  })
})

describe('catalogPublishFailure', () => {
  it('elimina el permiso cuando el backend lo rechaza definitivamente', () => {
    for (const code of [
      'PERMISSION_ALREADY_USED',
      'PERMISSION_INVALID',
      'PERMISSION_EXPIRED',
      'PERMISSION_REQUIRED',
    ]) {
      const result = catalogPublishFailure(new ApiError(code, 400, 'No válido.'))
      expect(result.removePermission).toBe(true)
      expect(result.canRetry).toBe(false)
      expect(result.message.length).toBeGreaterThan(0)
    }
  })

  it('conserva el permiso y permite reintentar ante errores transitorios', () => {
    const network = catalogPublishFailure(new ApiError('NETWORK', 0, 'Sin conexión.'))
    expect(network.removePermission).toBe(false)
    expect(network.canRetry).toBe(true)
    expect(network.message).toBe(
      'No pudimos confirmar la publicación. Revisa tu conexión y reintenta; el permiso se conserva.',
    )
    expect(catalogPublishFailure(new ApiError('REQUEST_IN_PROGRESS', 409, 'Ocupado.')).removePermission).toBe(false)
    expect(catalogPublishFailure(new ApiError('PAYLOAD_TOO_LARGE', 413, 'Grande.')).removePermission).toBe(false)
  })

  it('usa el mensaje público para errores desconocidos', () => {
    const result = catalogPublishFailure(new Error(''))
    expect(result.message).toBe('No pudimos completar la operación. Inténtalo de nuevo.')
    expect(result.removePermission).toBe(false)
    expect(result.canRetry).toBe(true)
  })
})

describe('catalogReusableProducts', () => {
  it('incluye precio USD solo para catálogos USD', () => {
    expect(catalog('USD').currency).toBe('USD')
    const usd = catalogReusableProducts(catalog('USD'))[0]
    expect(usd).toMatchObject({
      id: 'catalog:p1',
      name: 'Camisa',
      salePrice: '120.50',
      salePriceUsd: '120.50',
      currency: 'USD',
      source: 'catalog',
    })

    const cup = catalogReusableProducts(catalog('CUP'))[0]
    expect(cup).not.toHaveProperty('salePriceUsd')
    expect(cup.salePrice).toBe('120.50')
  })
})
