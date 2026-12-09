import { MAX_ITEMS_PER_MODE, MAX_LINES } from '../constants'
import type {
  CalculatorItemInput,
  MaterialLine,
  CostLine,
  Touched,
  ValidationErrors,
} from '../types'

type Line = MaterialLine | CostLine
type ItemRecord = Record<string, unknown>

export interface ItemsState<T extends CalculatorItemInput> {
  items: T[]
  activeId: string
  touched: Touched
  lastRemoved?: { item: T; index: number }
}

function asRecord(item: CalculatorItemInput): ItemRecord {
  return item as unknown as ItemRecord
}

function linesOf(item: CalculatorItemInput, list: string): Line[] {
  const value = asRecord(item)[list]
  return Array.isArray(value) ? (value as Line[]) : []
}

function setPath(item: CalculatorItemInput, path: string, value: string): CalculatorItemInput {
  const parts = path.split('.')
  if (parts.length === 1) {
    return { ...item, [parts[0] ?? '']: value } as CalculatorItemInput
  }
  if (parts[0] === 'operating') {
    const operating = asRecord(item).operating as Record<string, string> | undefined
    return {
      ...item,
      operating: { ...(operating ?? {}), [parts[1] ?? '']: value },
    } as unknown as CalculatorItemInput
  }
  const list = parts[0] ?? ''
  const lineId = parts[1] ?? ''
  const field = parts[2] ?? ''
  const lines = linesOf(item, list).map(line =>
    line.id === lineId ? { ...line, [field]: value } : line,
  )
  return { ...item, [list]: lines } as CalculatorItemInput
}

export function createItemsState<T extends CalculatorItemInput>(first: T): ItemsState<T> {
  return { items: [first], activeId: first.id, touched: {} }
}

export function addItem<T extends CalculatorItemInput>(s: ItemsState<T>, item: T): ItemsState<T> {
  if (s.items.length >= MAX_ITEMS_PER_MODE) return s
  return { ...s, items: [...s.items, item], activeId: item.id, lastRemoved: undefined }
}

export function duplicateItem<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  makeCopy: (item: T) => T,
): ItemsState<T> {
  const active = s.items.find(item => item.id === s.activeId)
  if (!active || s.items.length >= MAX_ITEMS_PER_MODE) return s
  const copy = makeCopy(active)
  return { ...s, items: [...s.items, copy], activeId: copy.id, lastRemoved: undefined }
}

export function removeItem<T extends CalculatorItemInput>(s: ItemsState<T>, id: string): ItemsState<T> {
  const index = s.items.findIndex(item => item.id === id)
  if (index < 0) return s
  const removed = s.items[index]
  if (!removed) return s
  const items = s.items.filter(item => item.id !== id)
  const previous = items[index - 1] ?? items[0]
  return {
    ...s,
    items,
    activeId: previous?.id ?? '',
    lastRemoved: { item: removed, index },
  }
}

export function undoRemove<T extends CalculatorItemInput>(s: ItemsState<T>): ItemsState<T> {
  const pending = s.lastRemoved
  if (!pending) return s
  const items = [...s.items]
  items.splice(pending.index, 0, pending.item)
  return { ...s, items, activeId: pending.item.id, lastRemoved: undefined }
}

export function selectItem<T extends CalculatorItemInput>(s: ItemsState<T>, id: string): ItemsState<T> {
  if (!s.items.some(item => item.id === id)) return s
  return { ...s, activeId: id }
}

export function updateField<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  id: string,
  path: string,
  value: string,
): ItemsState<T> {
  return {
    ...s,
    items: s.items.map(item => item.id === id ? setPath(item, path, value) as T : item),
  }
}

export function touchField<T extends CalculatorItemInput>(s: ItemsState<T>, path: string): ItemsState<T> {
  return { ...s, touched: { ...s.touched, [`${s.activeId}.${path}`]: true } }
}

export function touchAll<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  errors: Record<string, ValidationErrors>,
): ItemsState<T> {
  const touched: Touched = { ...s.touched }
  for (const [itemId, itemErrors] of Object.entries(errors)) {
    for (const field of Object.keys(itemErrors)) {
      touched[`${itemId}.${field}`] = true
    }
  }
  return { ...s, touched }
}

export function addLine<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  id: string,
  list: 'materials' | 'additionalCosts' | 'directCosts',
  line: Line,
): ItemsState<T> {
  return {
    ...s,
    items: s.items.map(item => {
      if (item.id !== id) return item
      const current = linesOf(item, list)
      if (current.length >= MAX_LINES) return item
      return { ...item, [list]: [...current, line] } as CalculatorItemInput as T
    }),
  }
}

export function updateLine<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  id: string,
  list: string,
  lineId: string,
  patch: Record<string, string>,
): ItemsState<T> {
  return {
    ...s,
    items: s.items.map(item => {
      if (item.id !== id) return item
      const lines = linesOf(item, list).map(line =>
        line.id === lineId ? { ...line, ...patch } : line,
      )
      return { ...item, [list]: lines } as CalculatorItemInput as T
    }),
  }
}

export function removeLine<T extends CalculatorItemInput>(
  s: ItemsState<T>,
  id: string,
  list: string,
  lineId: string,
): ItemsState<T> {
  return {
    ...s,
    items: s.items.map(item =>
      item.id === id
        ? { ...item, [list]: linesOf(item, list).filter(line => line.id !== lineId) } as CalculatorItemInput as T
        : item,
    ),
  }
}
