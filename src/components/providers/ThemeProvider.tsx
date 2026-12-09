import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  applyNativeChrome,
  getQvaPay,
  initialThemeMode,
  readTheme,
  watchSystemTheme,
  watchThemeChanges,
} from '../../lib/qvapay/sdk'
import type { ThemeMode } from '../../lib/qvapay/types'
import { ThemeContext, type ThemeContextValue } from './themeContext'

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>(initialThemeMode)
  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      inQvaPay: getQvaPay() !== undefined,
      nativeHeader: getQvaPay()?.ui?.header !== undefined,
    }),
    [mode],
  )

  useEffect(() => {
    let active = true
    void readTheme().then((theme) => {
      if (active) setMode(theme)
    })

    const unsubscribeNative = watchThemeChanges(setMode)
    const unsubscribeSystem = watchSystemTheme(setMode)

    return () => {
      active = false
      unsubscribeNative()
      unsubscribeSystem()
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = mode
    document.documentElement.style.colorScheme = mode
    void applyNativeChrome(mode)
  }, [mode])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
