import { apiBaseUrl } from './config'
import type { ApiErrorShape } from './types'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  readonly retryAfterSeconds?: number

  constructor(code: string, status: number, message: string, retryAfterSeconds?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.retryAfterSeconds = retryAfterSeconds
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !headers.has('content-type')) {
    headers.set('content-type', 'application/json')
  }

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, { ...init, headers })
  } catch (error) {
    const name =
      typeof error === 'object' && error !== null && 'name' in error
        ? (error as { name?: unknown }).name
        : undefined
    if (init.signal?.aborted || name === 'AbortError') {
      throw new ApiError('ABORTED', 0, 'Operación cancelada.')
    }
    throw new ApiError('NETWORK', 0, 'No pudimos conectar con el servidor.')
  }

  let body: unknown
  try {
    const text = await response.text()
    body = text ? JSON.parse(text) : null
  } catch {
    body = undefined
  }

  if (!response.ok) {
    const shape = (body ?? {}) as Partial<ApiErrorShape>
    const headerRetry = response.headers.get('retry-after')
    const parsedRetry = headerRetry === null ? Number.NaN : Number(headerRetry)
    const retry =
      typeof shape.retryAfterSeconds === 'number'
        ? shape.retryAfterSeconds
        : Number.isFinite(parsedRetry)
          ? parsedRetry
          : undefined
    throw new ApiError(
      shape.code ?? 'SERVICE_UNAVAILABLE',
      response.status,
      shape.message ?? 'No pudimos completar la operación.',
      retry,
    )
  }

  return body as T
}
