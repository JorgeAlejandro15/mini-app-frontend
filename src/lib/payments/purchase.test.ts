import { describe, expect, it, vi } from 'vitest'
import type { CreatePaymentResponse, VerifyPaymentResponse } from '../api/types'
import { runPurchase, type Checkpoint, type PurchaseDeps } from './purchase'

const created: CreatePaymentResponse = {
  orderId: 'o-1',
  transactionUuid: 't-1',
  amount: '0.15',
  amountCents: 15,
  currency: 'USD',
  expiresAt: '2026-11-25T12:15:00.000Z',
  payUrl: 'https://pay/1',
  status: 'pending',
}
const paid: VerifyPaymentResponse = {
  orderId: 'o-1',
  productId: 'quote',
  status: 'paid',
  permission: 'jwt-valido',
  permissionExpiresAt: '2026-11-26T12:00:00.000Z',
  grants: [{ type: 'quotes', expiresAt: '2026-11-26T12:00:00.000Z', quantity: 1 }],
}
const validated = {
  orderId: 'o-1',
  productId: 'quote' as const,
  permissionExpiresAt: paid.permissionExpiresAt,
  grants: paid.grants,
}

function makeDeps(overrides: Partial<PurchaseDeps> = {}): PurchaseDeps & {
  create: ReturnType<typeof vi.fn>
  pay: ReturnType<typeof vi.fn>
  verify: ReturnType<typeof vi.fn>
  validate: ReturnType<typeof vi.fn>
  save: ReturnType<typeof vi.fn>
  sleep: ReturnType<typeof vi.fn>
  onPhase: ReturnType<typeof vi.fn>
  onCheckpoint: ReturnType<typeof vi.fn>
} {
  return {
    create: vi.fn(async () => created),
    pay: vi.fn(async () => ({ status: 'paid', transaction_uuid: 't-1' })),
    verify: vi.fn(async () => paid),
    validate: vi.fn(async () => validated),
    save: vi.fn(),
    onPhase: vi.fn(),
    onCheckpoint: vi.fn(),
    newIdempotencyKey: () => 'idem-1',
    sleep: vi.fn(async () => {}),
    maxVerifyAttempts: 2,
    ...overrides,
  } as PurchaseDeps & {
    create: ReturnType<typeof vi.fn>
    pay: ReturnType<typeof vi.fn>
    verify: ReturnType<typeof vi.fn>
    validate: ReturnType<typeof vi.fn>
    save: ReturnType<typeof vi.fn>
    sleep: ReturnType<typeof vi.fn>
    onPhase: ReturnType<typeof vi.fn>
    onCheckpoint: ReturnType<typeof vi.fn>
  }
}

describe('runPurchase', () => {
  it('crea, paga, verifica, valida con el backend y guarda', async () => {
    const deps = makeDeps()

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('success')
    expect(deps.create).toHaveBeenCalledWith('quote', 'idem-1')
    expect(deps.pay).toHaveBeenCalledWith('t-1')
    expect(deps.validate).toHaveBeenCalledWith('jwt-valido')
    expect(deps.save).toHaveBeenCalledWith({ token: 'jwt-valido', verified: validated })
  })

  it('omite payInvoice cuando la factura de prueba ya está pagada', async () => {
    const deps = makeDeps({
      create: vi.fn(async () => ({ ...created, status: 'paid' as const })),
    })

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('success')
    expect(deps.pay).not.toHaveBeenCalled()
    expect(deps.verify).toHaveBeenCalledWith('o-1', 't-1')
  })

  it('no concede acceso solo porque payInvoice devolvió paid', async () => {
    const deps = makeDeps({
      verify: vi.fn(async () => {
        throw { code: 'PAYMENT_PENDING', retryAfterSeconds: 1 }
      }),
    })

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('pending')
    expect(deps.create).toHaveBeenCalledTimes(1)
    expect(deps.save).not.toHaveBeenCalled()
    expect(deps.sleep).toHaveBeenCalledWith(1000)
  })

  it('reanuda desde un checkpoint pagado sin crear ni pagar otra vez', async () => {
    const deps = makeDeps()
    const checkpoint: Checkpoint = {
      orderId: 'o-1',
      transactionUuid: 't-1',
      productId: 'quote',
      paid: true,
      idempotencyKey: 'idem-1',
    }

    await runPurchase(deps, 'quote', checkpoint)

    expect(deps.create).not.toHaveBeenCalled()
    expect(deps.pay).not.toHaveBeenCalled()
    expect(deps.verify).toHaveBeenCalledWith('o-1', 't-1')
  })

  it('trata USER_CANCELLED como cancelación sin mensaje de error', async () => {
    const deps = makeDeps({
      pay: vi.fn(async () => {
        throw { code: 'USER_CANCELLED' }
      }),
    })

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('cancelled')
    expect(outcome.message).toBeUndefined()
    expect(deps.verify).not.toHaveBeenCalled()
  })

  it('no guarda permiso si el pago fue cancelado', async () => {
    const deps = makeDeps({
      verify: vi.fn(async () => {
        throw { code: 'PAYMENT_CANCELLED', message: 'El pago fue cancelado.' }
      }),
    })

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('error')
    expect(outcome.message).toBe('El pago fue cancelado.')
    expect(deps.save).not.toHaveBeenCalled()
  })

  it('no guarda permiso si el backend no valida el token', async () => {
    const deps = makeDeps({
      validate: vi.fn(async () => {
        throw new Error('PERMISSION_INVALID')
      }),
    })

    const outcome = await runPurchase(deps, 'quote')

    expect(outcome.kind).toBe('error')
    expect(outcome.message).toMatch(/validar el permiso/i)
    expect(deps.save).not.toHaveBeenCalled()
  })
})
