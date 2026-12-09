import { useCallback, useState } from 'react'
import type { CalculatorMode } from '../types'

export interface DownloadedReports {
  downloaded: CalculatorMode[]
  markDownloaded: (mode: CalculatorMode) => void
  reset: () => void
}

export function useDownloadedReports(): DownloadedReports {
  const [downloaded, setDownloaded] = useState<CalculatorMode[]>([])

  const markDownloaded = useCallback((mode: CalculatorMode) => {
    setDownloaded(current => current.includes(mode) ? current : [...current, mode])
  }, [])

  const reset = useCallback(() => setDownloaded([]), [])

  return { downloaded, markDownloaded, reset }
}
