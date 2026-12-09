import { createProductionItem } from '../../constants'
import { useCalculatorItems } from '../../lib/useCalculatorItems'
import { calculateProductionItem, validateProductionItem } from './calculate'

export function useProductionItems() {
  return useCalculatorItems({
    mode: 'production',
    createItem: createProductionItem,
    calculateItem: calculateProductionItem,
    validateItem: validateProductionItem,
  })
}
