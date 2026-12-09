import { describe, expect, it } from 'vitest'
import type { MaterialLine, ProductionItemInput } from '../types'
import { createCommerceItem, createProductionItem } from '../constants'
import {
  addItem,
  createItemsState,
  duplicateItem,
  removeItem,
  removeLine,
  touchAll,
  touchField,
  undoRemove,
} from './itemsState'

function line(id: string): MaterialLine {
  return { id, name: `Material ${id}`, unitPrice: '1', quantity: '1' }
}

describe('itemsState', () => {
  it('añade hasta 20 ítems y selecciona el nuevo', () => {
    let s = createItemsState(createCommerceItem('i1'))
    for (let n = 2; n <= 20; n++) s = addItem(s, createCommerceItem(`i${n}`))
    expect(s.items).toHaveLength(20)
    expect(s.activeId).toBe('i20')
    expect(addItem(s, createCommerceItem('i21')).items).toHaveLength(20)
  })

  it('duplica con id nuevo y nombre Copia de X', () => {
    const s = duplicateItem(
      createItemsState({ ...createCommerceItem('i1'), name: 'Camisa' }),
      i => ({ ...i, id: 'i2', name: `Copia de ${i.name}` }),
    )
    expect(s.items.map(i => i.name)).toEqual(['Camisa', 'Copia de Camisa'])
    expect(s.activeId).toBe('i2')
  })

  it('borra el último permitido y lo restaura en su posición', () => {
    const s = removeItem(createItemsState(createProductionItem('p1')), 'p1')
    expect(s.items).toHaveLength(0)
    expect(undoRemove(s).items[0]?.id).toBe('p1')
  })

  it('permite borrar el último ítem de Comercio', () => {
    const s = removeItem(createItemsState(createCommerceItem('c1')), 'c1')
    expect(s.items).toHaveLength(0)
    expect(s.activeId).toBe('')
  })

  it('usa rutas estables al borrar una línea intermedia', () => {
    const s = createItemsState({
      ...createProductionItem('p1'),
      materials: [line('a'), line('b'), line('c')],
    })
    const next = removeLine(s, 'p1', 'materials', 'b')
    const materials = (next.items[0] as ProductionItemInput).materials
    expect(materials.map(l => l.id)).toEqual(['a', 'c'])
  })

  it('touchField guarda la ruta con el id del ítem activo', () => {
    const s = createItemsState(createCommerceItem('i1'))
    expect(touchField(s, 'name').touched['i1.name']).toBe(true)
  })

  it('touchAll marca todos los errores de todos los ítems', () => {
    const s = createItemsState(createCommerceItem('i1'))
    expect(touchAll(s, { i1: { name: 'x' } }).touched['i1.name']).toBe(true)
  })
})
