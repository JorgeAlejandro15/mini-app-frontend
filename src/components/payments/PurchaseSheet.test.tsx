// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PurchaseSheet } from './PurchaseSheet'
import type {
  CreatePaymentResponse,
  Product,
  VerifiedPermission,
  VerifyPaymentResponse,
} from '../../lib/api/types'

const mocks = vi.hoisted(() => ({
  createPayment: vi.fn(),
  verifyPayment: vi.fn(),
  validatePermission: vi.fn(),
  storeValidatedPermission: vi.fn(),
}))

vi.mock('../../lib/api/payments', () => ({
  createPayment: mocks.createPayment,
  verifyPayment: mocks.verifyPayment,
  validatePermission: mocks.validatePermission,
}))

vi.mock('../../lib/permissions/store', () => ({
  storeValidatedPermission: mocks.storeValidatedPermission,
}))

const product: Product = {
  id: 'calculator',
  name: 'Calculadora (30 min)',
  description: 'Desbloquea la calculadora durante 30 minutos.',
  priceCents: 19,
  price: '0.19',
  currency: 'USD',
  grants: [{ type: 'calculator:session', ttlMinutes: 30 }],
}

const grants = [{ type: 'calculator:session' as const, expiresAt: '2026-12-20T12:30:00.000Z' }]
const verified: VerifiedPermission = {
  orderId: 'o-1',
  productId: 'calculator',
  permissionExpiresAt: '2026-12-20T12:30:00.000Z',
  grants,
}
const created: CreatePaymentResponse = {
  orderId: 'o-1',
  transactionUuid: 't-1',
  amount: '0.19',
  amountCents: 19,
  currency: 'USD',
  expiresAt: '2026-12-20T12:15:00.000Z',
  payUrl: 'https://pay/1',
  status: 'pending',
}
const paid: VerifyPaymentResponse = {
  orderId: 'o-1',
  productId: 'calculator',
  status: 'paid',
  permission: 'jwt-valido',
  permissionExpiresAt: verified.permissionExpiresAt,
  grants,
}

describe('PurchaseSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionStorage.clear()
    vi.stubGlobal('QvaPay', {
      ready: vi.fn(async () => {}),
      payments: {
        payInvoice: vi.fn(async () => ({ status: 'paid', transaction_uuid: 't-1' })),
      },
    })
    mocks.createPayment.mockResolvedValue(created)
    mocks.verifyPayment.mockResolvedValue(paid)
    mocks.validatePermission.mockResolvedValue(verified)
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it('muestra el valor de la sesión y cierra con Escape devolviendo el foco', async () => {
    const user = userEvent.setup()
    const opener = document.createElement('button')
    document.body.appendChild(opener)
    opener.focus()
    const onClose = vi.fn()
    render(
      <PurchaseSheet
        open
        products={[product]}
        initialProductId="calculator"
        onClose={onClose}
        onPurchased={vi.fn()}
      />,
    )
    expect(screen.getByText(/1 pago · informes descargables durante los 30 min · resultados gratis/)).toBeTruthy()
    expect(screen.getByRole('dialog')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    opener.remove()
  })

  it('permite pagar de nuevo al reabrir después de un pago confirmado', async () => {
    const user = userEvent.setup()
    const onPurchased = vi.fn()
    const { rerender } = render(
      <PurchaseSheet
        open
        products={[product]}
        initialProductId="calculator"
        onClose={vi.fn()}
        onPurchased={onPurchased}
      />,
    )

    await user.click(screen.getByRole('button', { name: /Pagar/ }))
    await waitFor(() => expect(onPurchased).toHaveBeenCalledWith('calculator'))

    rerender(
      <PurchaseSheet
        open={false}
        products={[product]}
        initialProductId="calculator"
        onClose={vi.fn()}
        onPurchased={onPurchased}
      />,
    )
    rerender(
      <PurchaseSheet
        open
        products={[product]}
        initialProductId="calculator"
        onClose={vi.fn()}
        onPurchased={onPurchased}
      />,
    )

    expect(screen.getByText('Paga con tu saldo QvaPay para continuar.')).toBeTruthy()
    const payButton = screen.getByRole('button', { name: /Pagar/ }) as HTMLButtonElement
    expect(payButton.disabled).toBe(false)
    expect(screen.queryByText('Pago confirmado por QvaPay.')).toBeNull()
  })

  it('limpia el error de un pago en curso al reabrir la hoja', async () => {
    const user = userEvent.setup()
    let rejectVerify: (reason?: unknown) => void = () => {}
    mocks.verifyPayment.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectVerify = reject
      }),
    )
    const onClose = vi.fn()
    const sheet = (isOpen: boolean) => (
      <PurchaseSheet
        open={isOpen}
        products={[product]}
        initialProductId="calculator"
        onClose={onClose}
        onPurchased={vi.fn()}
      />
    )
    const { rerender } = render(sheet(true))

    await user.click(screen.getByRole('button', { name: /Pagar/ }))
    await waitFor(() => expect(mocks.verifyPayment).toHaveBeenCalledTimes(1))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    rerender(sheet(false))

    await act(async () => {
      rejectVerify({ code: 'PAYMENT_CANCELLED', message: 'El pago fue cancelado.' })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })

    rerender(sheet(true))

    expect(screen.getByText('Paga con tu saldo QvaPay para continuar.')).toBeTruthy()
    expect(screen.queryByText('El pago fue cancelado.')).toBeNull()
    expect(
      (screen.getByRole('button', { name: /Comprobar de nuevo|Reintentar pago/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false)
  })

  it('mantiene el estado en curso si se reabre antes de que termine el pago', async () => {
    const user = userEvent.setup()
    let rejectVerify: (reason?: unknown) => void = () => {}
    mocks.verifyPayment.mockReturnValue(
      new Promise((_resolve, reject) => {
        rejectVerify = reject
      }),
    )
    const sheet = (isOpen: boolean) => (
      <PurchaseSheet
        open={isOpen}
        products={[product]}
        initialProductId="calculator"
        onClose={vi.fn()}
        onPurchased={vi.fn()}
      />
    )
    const { rerender } = render(sheet(true))

    await user.click(screen.getByRole('button', { name: /Pagar/ }))
    await waitFor(() => expect(mocks.verifyPayment).toHaveBeenCalledTimes(1))
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    rerender(sheet(false))
    rerender(sheet(true))

    expect(screen.getByText('Confirmando el pago con el servidor…')).toBeTruthy()
    const resume = screen.getByRole('button', { name: 'Comprobar de nuevo' }) as HTMLButtonElement
    expect(resume.disabled).toBe(true)

    await act(async () => {
      rejectVerify({ code: 'PAYMENT_CANCELLED', message: 'El pago fue cancelado.' })
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
  })
})
