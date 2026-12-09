import type {
  CreatePaymentResponse,
  ProductId,
  VerifiedPermission,
  VerifyPaymentResponse,
} from '../api/types'

export type PurchasePhase =
  | 'idle'
  | 'creating'
  | 'paying'
  | 'verifying'
  | 'success'
  | 'error'
  | 'cancelled'
  | 'pending'

export interface Checkpoint {
  orderId: string
  transactionUuid: string
  productId: ProductId
  paid: boolean
  idempotencyKey: string
  status?: 'paid' | 'pending'
}

export interface PurchaseOutcome {
  kind: 'success' | 'cancelled' | 'error' | 'pending'
  message?: string
  checkpoint?: Checkpoint
  verified?: { token: string; verified: VerifiedPermission }
}

export interface PurchaseDeps {
  create(productId: ProductId, idempotencyKey: string): Promise<CreatePaymentResponse>
  pay(transactionUuid: string): Promise<{ status: string; transaction_uuid: string }>
  verify(orderId: string, transactionUuid: string): Promise<VerifyPaymentResponse>
  validate(token: string): Promise<VerifiedPermission>
  save(input: { token: string; verified: VerifiedPermission }): void
  onPhase(phase: PurchasePhase, message?: string): void
  onCheckpoint(checkpoint: Checkpoint): void
  newIdempotencyKey(): string
  sleep(ms: number): Promise<void>
  maxVerifyAttempts?: number
}
