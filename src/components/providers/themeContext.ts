import { createContext, useContext } from 'react'
import type { ThemeMode } from '../../lib/qvapay/types'

export interface ThemeContextValue {
  mode: ThemeMode
  inQvaPay: boolean
  nativeHeader: boolean
}

export const ThemeContext = createContext<ThemeContextValue>({
  mode: 'light',
  inQvaPay: false,
  nativeHeader: false,
})

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext)
}
