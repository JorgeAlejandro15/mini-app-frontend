import { useCallback, useEffect, useRef, useState } from 'react'

export interface TransientStatus {
  status: string | undefined
  show: (text: string, ms?: number) => void
  clear: () => void
}

/** Estado de mensaje con caducidad, para que un aviso no quede pegado en la barra. */
export function useTransientStatus(defaultMs = 5000): TransientStatus {
  const [status, setStatus] = useState<string | undefined>()
  const timer = useRef<number | undefined>(undefined)

  const clear = useCallback(() => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = undefined
    setStatus(undefined)
  }, [])

  const show = useCallback((text: string, ms = defaultMs) => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setStatus(undefined)
    }, ms)
    setStatus(text)
  }, [defaultMs])

  useEffect(() => () => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
  }, [])

  return { status, show, clear }
}
