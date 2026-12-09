import { createCommerceItem } from '../../constants'
import { useCalculatorItems } from '../../lib/useCalculatorItems'
import { calculateCommerceItem, validateCommerceItem } from './calculate'

export function useCommerceItems() {
  return useCalculatorItems({
    mode: 'commerce',
    createItem: createCommerceItem,
    calculateItem: calculateCommerceItem,
    validateItem: validateCommerceItem,
  })
}
