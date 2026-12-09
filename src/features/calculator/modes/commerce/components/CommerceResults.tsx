import { PriceCard } from '../../../components/PriceCard'
import type { BaseItemCalculation, RoundingMode } from '../../../types'

interface Props {
  calculation: BaseItemCalculation | undefined
  rounding: RoundingMode
  onRoundingChange: (mode: RoundingMode) => void
}

export function CommerceResults({ calculation, rounding, onRoundingChange }: Props) {
  return <PriceCard calculation={calculation} rounding={rounding} noun="producto" onRoundingChange={onRoundingChange} />
}
