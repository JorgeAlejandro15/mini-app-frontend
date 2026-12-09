import { createServiceItem } from '../../constants'
import { useCalculatorItems } from '../../lib/useCalculatorItems'
import { calculateServiceItem, validateServiceItem } from './calculate'

export function useServiceItems() {
  return useCalculatorItems({
    mode: 'services',
    createItem: createServiceItem,
    calculateItem: calculateServiceItem,
    validateItem: validateServiceItem,
  })
}
