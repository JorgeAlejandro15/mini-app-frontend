import { useLayoutEffect, useSyncExternalStore } from 'react'
import { remainingMinutes, sessionWarning } from './statusView'

export interface SessionCountdown {
  remainingMs: number
  remainingMinutes: number
  warning: 'five' | 'one' | null
  expired: boolean
}

let currentNow = Date.now()
let tickMs = 30_000
let interval: number | undefined
const listeners = new Set<() => void>()

function notify(): void {
  currentNow = Date.now()
  for (const listener of listeners) listener()
}

function setTickMs(next: number): void {
  if (next === tickMs) return
  tickMs = next
  if (listeners.size > 0) {
    window.clearInterval(interval)
    interval = window.setInterval(notify, tickMs)
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    interval = window.setInterval(notify, tickMs)
    window.addEventListener('visibilitychange', notify)
    window.addEventListener('focus', notify)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearInterval(interval)
      interval = undefined
      tickMs = 30_000
      window.removeEventListener('visibilitychange', notify)
      window.removeEventListener('focus', notify)
    }
  }
}

function getSnapshot(): number {
  return currentNow
}

export function useSessionCountdown(expiresAt?: string): SessionCountdown {
  const now = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  const remainingMs = expiresAt ? Math.max(0, Date.parse(expiresAt) - now) : 0
  const fastTick = remainingMs > 0 && remainingMs <= 60_000

  // En el montaje esto refresca currentNow antes de que useSyncExternalStore
  // termine de suscribirse; al cambiar expiresAt notifica a los suscriptores y
  // fuerza el recálculo inmediato sin esperar al siguiente tick.
  useLayoutEffect(() => {
    setTickMs(fastTick ? 1_000 : 30_000)
    notify()
  }, [expiresAt, fastTick])

  return {
    remainingMs,
    remainingMinutes: remainingMinutes(remainingMs),
    warning: sessionWarning(remainingMs),
    expired: Boolean(expiresAt) && remainingMs <= 0,
  }
}
