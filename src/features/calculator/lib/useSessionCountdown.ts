import { useEffect, useState } from 'react'
import { remainingMinutes, sessionWarning } from './statusView'

export interface SessionCountdown {
  remainingMs: number
  remainingMinutes: number
  warning: 'five' | 'one' | null
  expired: boolean
}

export function useSessionCountdown(expiresAt?: string): SessionCountdown {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const tick = () => setNow(Date.now())
    const interval = window.setInterval(tick, 30_000)
    window.addEventListener('visibilitychange', tick)
    window.addEventListener('focus', tick)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('visibilitychange', tick)
      window.removeEventListener('focus', tick)
    }
  }, [expiresAt])

  const remainingMs = expiresAt ? Math.max(0, Date.parse(expiresAt) - now) : 0

  return {
    remainingMs,
    remainingMinutes: remainingMinutes(remainingMs),
    warning: sessionWarning(remainingMs),
    expired: Boolean(expiresAt) && remainingMs <= 0,
  }
}
