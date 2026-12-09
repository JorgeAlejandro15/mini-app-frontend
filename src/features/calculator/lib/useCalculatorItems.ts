import { useCallback, useMemo, useState } from 'react'
import { createId } from '../../../lib/id'
import { MAX_ITEMS_PER_MODE } from '../constants'
import {
  addItem,
  addLine,
  createItemsState,
  duplicateItem,
  removeItem,
  removeLine,
  selectItem,
  touchAll,
  touchField,
  undoRemove,
  updateField,
  updateLine,
} from './itemsState'
import { calculateSession } from './session'
import type {
  BaseItemCalculation,
  CalculatorItemInput,
  CalculatorMode,
  SessionCalculation,
  ValidationErrors,
} from '../types'

export interface CalculatorItemsResult<
  TInput extends CalculatorItemInput,
  TCalc extends BaseItemCalculation,
> {
  items: TInput[]
  activeItem: TInput | undefined
  activeId: string
  session: SessionCalculation<TCalc>
  errors: ValidationErrors
  allErrors: Record<string, ValidationErrors>
  firstInvalidId?: string
  canAdd: boolean
  canRemove: boolean
  atLimit: boolean
  addItem(): void
  duplicateItem(): void
  removeItem(): void
  undoRemove(): void
  selectItem(id: string): void
  updateField(path: string, value: string): void
  touchField(path: string): void
  touchAll(): void
  addLine(list: string): void
  updateLine(list: string, lineId: string, patch: Record<string, string>): void
  removeLine(list: string, lineId: string): void
}

interface Args<TInput extends CalculatorItemInput, TCalc extends BaseItemCalculation> {
  mode: CalculatorMode
  createItem: () => TInput
  calculateItem: (input: TInput) => TCalc
  validateItem: (input: TInput) => ValidationErrors
  initialItems?: TInput[]
}

export function useCalculatorItems<
  TInput extends CalculatorItemInput,
  TCalc extends BaseItemCalculation,
>(args: Args<TInput, TCalc>): CalculatorItemsResult<TInput, TCalc> {
  const [state, setState] = useState(() => {
    const first = args.initialItems?.[0] ?? args.createItem()
    const items = args.initialItems && args.initialItems.length > 0
      ? [...args.initialItems]
      : [first]
    return { ...createItemsState(first), items, activeId: first.id }
  })

  const session = useMemo(
    () => calculateSession(state.items, args.calculateItem, args.validateItem),
    [state.items, args.calculateItem, args.validateItem],
  )

  const allErrors = session.errors
  const errors = useMemo(() => {
    const active: ValidationErrors = {}
    for (const [path, message] of Object.entries(allErrors[state.activeId] ?? {})) {
      if (state.touched[`${state.activeId}.${path}`]) active[path] = message
    }
    return active
  }, [allErrors, state.activeId, state.touched])

  const activeItem = state.items.find(item => item.id === state.activeId)

  const add = useCallback(() => {
    setState(s => addItem(s, args.createItem()))
  }, [args])

  const duplicate = useCallback(() => {
    setState(s => duplicateItem(s, item => ({
      ...item,
      id: createId(),
      name: `Copia de ${item.name}`,
    }) as TInput))
  }, [])

  const remove = useCallback(() => {
    setState(s => removeItem(s, s.activeId))
  }, [])

  const undo = useCallback(() => setState(s => undoRemove(s)), [])
  const select = useCallback((id: string) => setState(s => selectItem(s, id)), [])
  const update = useCallback((path: string, value: string) => {
    setState(s => updateField(s, s.activeId, path, value))
  }, [])
  const touch = useCallback((path: string) => setState(s => touchField(s, path)), [])
  const touchEvery = useCallback(() => setState(s => touchAll(s, session.errors)), [session.errors])

  const addALine = useCallback((list: string) => {
    const line = list === 'materials'
      ? { id: createId(), name: '', unitPrice: '', quantity: '1' }
      : { id: createId(), name: '', amount: '' }
    setState(s => addLine(s, s.activeId, list as 'materials' | 'additionalCosts' | 'directCosts', line))
  }, [])

  const updateALine = useCallback((list: string, lineId: string, patch: Record<string, string>) => {
    setState(s => updateLine(s, s.activeId, list, lineId, patch))
  }, [])

  const removeALine = useCallback((list: string, lineId: string) => {
    setState(s => removeLine(s, s.activeId, list, lineId))
  }, [])

  return {
    items: state.items,
    activeItem,
    activeId: state.activeId,
    session,
    errors,
    allErrors,
    firstInvalidId: session.firstInvalidId,
    canAdd: state.items.length < MAX_ITEMS_PER_MODE,
    canRemove: state.items.length > 0,
    atLimit: state.items.length >= MAX_ITEMS_PER_MODE,
    addItem: add,
    duplicateItem: duplicate,
    removeItem: remove,
    undoRemove: undo,
    selectItem: select,
    updateField: update,
    touchField: touch,
    touchAll: touchEvery,
    addLine: addALine,
    updateLine: updateALine,
    removeLine: removeALine,
  }
}
