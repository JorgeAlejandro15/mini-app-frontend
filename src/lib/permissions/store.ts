import { useSyncExternalStore } from 'react'
import { ApiError } from '../api/client'
import { consumeGrant as apiConsumeGrant, validatePermission } from '../api/payments'
import type { Grant, VerifiedPermission } from '../api/types'
import { errorCodeOf } from '../payments/errors'
import { createId } from '../id'
import { sessionPermissionStorage, type PermissionStorage } from './storage'
import { selectQuoteGrant } from './select'
import type { PermissionSnapshot, StoredPermission } from './types'

const VALIDATION_TIMEOUT_MS = 15_000

let storage: PermissionStorage = sessionPermissionStorage()
let records: StoredPermission[] = []
let snapshot: PermissionSnapshot = { records }
let ready = false
let lastExpiredCalculatorGrant: Grant | undefined
const listeners = new Set<() => void>()
let generation = 0
let revision = 0
let inFlight: Promise<void> | null = null

type ValidationResult =
  | { kind: 'validated'; stored: StoredPermission; verified: VerifiedPermission }
  | { kind: 'removed'; stored: StoredPermission; expiredCalculatorGrant?: Grant }
  | { kind: 'pending'; stored: StoredPermission }

function isGrantShape(value: unknown): value is Grant {
  if (typeof value !== 'object' || value === null) return false
  const grant = value as Partial<Grant>
  return typeof grant.type === 'string' && typeof grant.expiresAt === 'string'
}

/** Los registros vienen de sessionStorage: cualquier forma inesperada se descarta. */
function isStoredPermission(value: unknown): value is StoredPermission {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Partial<StoredPermission>
  return (
    typeof candidate.orderId === 'string' &&
    typeof candidate.token === 'string' &&
    typeof candidate.permissionExpiresAt === 'string' &&
    Array.isArray(candidate.grants) &&
    candidate.grants.every(isGrantShape) &&
    typeof candidate.quoteUsed === 'number' &&
    Number.isFinite(candidate.quoteUsed)
  )
}

function notify(): void {
  for (const listener of listeners) listener()
}

function publish(next: StoredPermission[], nextReady = ready): void {
  records = next
  snapshot = { records }
  ready = nextReady
  notify()
}

/** Conserva los registros persistidos que no están siendo mutados, incluidos los pendientes. */
function mergePersisted(
  next: StoredPermission[],
  exclude: ReadonlySet<string> = new Set(),
): StoredPermission[] {
  const merged = [...next]
  const seen = new Set(merged.map((record) => record.orderId))
  for (const stored of storage.read().filter(isStoredPermission)) {
    if (exclude.has(stored.orderId) || seen.has(stored.orderId)) continue
    merged.push(stored)
    seen.add(stored.orderId)
  }
  return merged
}

function withTimeout<T>(promise: Promise<T>, timeoutMs = VALIDATION_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new ApiError('NETWORK', 0, 'La validación del permiso tardó demasiado.')),
      timeoutMs,
    )
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer !== undefined) clearTimeout(timer)
  })
}

async function classify(
  stored: StoredPermission,
  validate: (token: string) => Promise<VerifiedPermission>,
): Promise<ValidationResult> {
  if (!isStoredPermission(stored)) return { kind: 'removed', stored }
  try {
    const verified = await withTimeout(validate(stored.token))
    return { kind: 'validated', stored, verified }
  } catch (error) {
    const code = errorCodeOf(error)
    if (code === 'PERMISSION_INVALID' || code === 'PERMISSION_EXPIRED') {
      const expiredCalculatorGrant =
        code === 'PERMISSION_EXPIRED'
          ? (Array.isArray(stored.grants) ? stored.grants : []).find(
              (grant) => isGrantShape(grant) && grant.type === 'calculator:session',
            )
          : undefined
      return { kind: 'removed', stored, expiredCalculatorGrant }
    }
    // Error transitorio: se conserva para no obligar a pagar otra vez,
    // pero no se concede acceso hasta que se pueda revalidar.
    return { kind: 'pending', stored }
  }
}

async function performInitialization(
  validate: (token: string) => Promise<VerifiedPermission>,
): Promise<void> {
  const runGeneration = generation
  const runRevision = revision
  const input = storage.read().filter(isStoredPermission)
  const results = await Promise.all(input.map((stored) => classify(stored, validate)))
  if (runGeneration !== generation) return

  const current = storage.read().filter(isStoredPermission)
  const resultByOrderId = new Map(results.map((result) => [result.stored.orderId, result]))
  const validatedIds = new Set(records.map((record) => record.orderId))
  const nextValidated: StoredPermission[] = []
  const nextPending: StoredPermission[] = []
  let expiredGrant: Grant | undefined

  for (const stored of current) {
    const result = resultByOrderId.get(stored.orderId)
    if (
      !result ||
      result.stored.token !== stored.token ||
      (result.kind === 'validated' && result.verified.orderId !== stored.orderId)
    ) {
      if (validatedIds.has(stored.orderId)) nextValidated.push(stored)
      else nextPending.push(stored)
      continue
    }
    if (result.kind === 'validated') {
      nextValidated.push({
        ...stored,
        productId: result.verified.productId,
        permissionExpiresAt: result.verified.permissionExpiresAt,
        grants: result.verified.grants,
        quoteUsed:
          typeof stored.quoteUsed === 'number' && Number.isFinite(stored.quoteUsed)
            ? stored.quoteUsed
            : 0,
      })
    } else if (result.kind === 'pending') {
      nextPending.push(stored)
    } else if (result.expiredCalculatorGrant && runRevision === revision) {
      expiredGrant = result.expiredCalculatorGrant
    }
  }

  storage.write([...nextValidated, ...nextPending])
  records = nextValidated
  snapshot = { records }
  if (runRevision === revision) ready = nextPending.length === 0
  if (expiredGrant) lastExpiredCalculatorGrant = expiredGrant
  notify()
}

export function configurePermissionStorage(next: PermissionStorage): void {
  storage = next
}

export function resetPermissionStore(): void {
  generation += 1
  revision += 1
  inFlight = null
  lastExpiredCalculatorGrant = undefined
  publish([], false)
  listeners.clear()
}

/** Memoria de la pestaña: solo para el aviso de sesión terminada, nunca para desbloquear. */
export function getLastExpiredCalculatorGrant(): Grant | undefined {
  return lastExpiredCalculatorGrant
}

export function clearLastExpiredCalculatorGrant(): void {
  lastExpiredCalculatorGrant = undefined
}

export function isPermissionsReady(): boolean {
  return ready
}

export function initializePermissions(
  validate: (token: string) => Promise<VerifiedPermission> = validatePermission,
): Promise<void> {
  if (inFlight) return inFlight
  const run = performInitialization(validate)
  inFlight = run
  return run.finally(() => {
    if (inFlight === run) inFlight = null
  })
}

export function storeValidatedPermission(input: {
  token: string
  verified: VerifiedPermission
}): void {
  const { token, verified } = input
  const record: StoredPermission = {
    orderId: verified.orderId,
    productId: verified.productId,
    token,
    permissionExpiresAt: verified.permissionExpiresAt,
    grants: verified.grants,
    quoteUsed: 0,
  }
  revision += 1
  const next = [...records.filter((item) => item.orderId !== record.orderId), record]
  storage.write(mergePersisted(next, new Set([record.orderId])))
  if (
    Array.isArray(record.grants) &&
    record.grants.some(
      (grant) => isGrantShape(grant) && grant.type === 'calculator:session',
    )
  ) {
    lastExpiredCalculatorGrant = undefined
  }
  publish(next, true)
}

export interface QuoteConsumeResult {
  consumed: boolean
  remaining: number
}

export async function consumeQuoteGrant(
  orderId: string,
  consume: (token: string) => Promise<QuoteConsumeResult> = (token) =>
    apiConsumeGrant(token, 'quotes', createId()),
): Promise<QuoteConsumeResult> {
  const index = records.findIndex((record) => record.orderId === orderId)
  if (index < 0) return { consumed: false, remaining: 0 }

  const initial = records[index]
  const selected = selectQuoteGrant({ records: [initial] })
  if (!selected || selected.grant.quantity === undefined) {
    return { consumed: false, remaining: 0 }
  }

  const result = await consume(initial.token)
  if (result.consumed) {
    const current = records.find((record) => record.orderId === orderId)
    if (current && current.token === initial.token) {
      const quantity = selectQuoteGrant({ records: [current] })?.grant.quantity ?? selected.grant.quantity
      const next = records.map((record) =>
        record.orderId === orderId
          ? { ...record, quoteUsed: Math.max(0, quantity - result.remaining) }
          : record,
      )
      revision += 1
      storage.write(mergePersisted(next))
      publish(next)
    }
  }
  return result
}

/** Elimina un permiso ya usado o rechazado definitivamente por el backend. */
export function removePermission(orderId: string): void {
  const exists =
    records.some((record) => record.orderId === orderId) ||
    storage.read().some((record) => record.orderId === orderId)
  if (!exists) return
  revision += 1
  const next = records.filter((record) => record.orderId !== orderId)
  storage.write(mergePersisted(next, new Set([orderId])))
  publish(next)
}

export function subscribePermissions(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getPermissionsSnapshot(): PermissionSnapshot {
  return snapshot
}

export function usePermissions(): PermissionSnapshot {
  return useSyncExternalStore(
    subscribePermissions,
    getPermissionsSnapshot,
    getPermissionsSnapshot,
  )
}
