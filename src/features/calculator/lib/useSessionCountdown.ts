import { useLayoutEffect, useSyncExternalStore } from 'react'
import { remainingMinutes, sessionWarning } from './statusView'

export interface SessionCountdown {
  remainingMs: number
  remainingMinutes: number
  warning: 'five' | 'one' | null
  expired: boolean
}

let currentNow = Date.now()
let interval: number | undefined
const listeners = new Set<() => void>()

function notify(): void {
  currentNow = Date.now()
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  if (listeners.size === 1) {
    interval = window.setInterval(notify, 30_000)
    window.addEventListener('visibilitychange', notify)
    window.addEventListener('focus', notify)
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      window.clearInterval(interval)
      interval = undefined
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

  // En el montaje esto refresca currentNow antes de que useSyncExternalStore
  // termine de suscribirse; al cambiar expiresAt notifica a los suscriptores y
  // fuerza el recálculo inmediato sin esperar al siguiente tick.
  useLayoutEffect(() => {
    notify()
  }, [expiresAt])

  const remainingMs = expiresAt ? Math.max(0, Date.parse(expiresAt) - now) : 0

  return {
    remainingMs,
    remainingMinutes: remainingMinutes(remainingMs),
    warning: sessionWarning(remainingMs),
    expired: Boolean(expiresAt) && remainingMs <= 0,
  }
}
