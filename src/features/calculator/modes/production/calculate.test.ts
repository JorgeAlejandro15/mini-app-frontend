import { describe, expect, it } from 'vitest'
import { createProductionItem } from '../../constants'
import type { ProductionItemInput } from '../../types'
import { calculateProductionItem, capacityWarningText, validateProductionItem } from './calculate'

function item(overrides: Partial<ProductionItemInput> = {}): ProductionItemInput {
  return {
    ...createProductionItem('p1'),
    name: 'Bolso',
    ...overrides,
  }
}

describe('calculateProductionItem', () => {
  it('calcula todo por unidad y multiplica totales por cantidad', () => {
    const r = calculateProductionItem(item({
      quantity: '3',
      materials: [{ id: 'm1', name: 'Tela', unitPrice: '200', quantity: '1' }],
      hours: '0.5',
      hourlyRate: '10',
      laborMode: 'hourly',
      operating: { monthlyFixedCosts: '1000', monthlyBillableHours: '100' },
    }))
    expect(r.materialsCost.toString()).toBe('200')
    expect(r.laborCost.toString()).toBe('5')
    expect(r.operatingCost.toString()).toBe('5')
    expect(r.totalUnitCost.toString()).toBe('210')
    expect(r.totalCost.toString()).toBe('630')
    expect(r.totalHours.toString()).toBe('1.5')
  })

  it('expone cada material con nombre, cantidad, precio y coste de línea', () => {
    const r = calculateProductionItem(item({
      materials: [
        { id: 'm1', name: 'Tela', unitPrice: '200', quantity: '2' },
        { id: 'm2', name: '', unitPrice: '0.5', quantity: '3' },
        { id: 'm3', name: '', unitPrice: '', quantity: '' },
      ],
    }))

    expect(r.materials.map((m) => ({
      name: m.name,
      quantity: m.quantity.toString(),
      unitPrice: m.unitPrice.toString(),
      lineCost: m.lineCost.toString(),
    }))).toEqual([
      { name: 'Tela', quantity: '2', unitPrice: '200', lineCost: '400' },
      { name: 'Material', quantity: '3', unitPrice: '0.5', lineCost: '1.5' },
    ])
  })

  it('incluye la cantidad del producto en el coste total de cada línea de material', () => {
    const r = calculateProductionItem(item({
      quantity: '3',
      hours: '1',
      hourlyRate: '10',
      materials: [{ id: 'm1', name: 'Tela', unitPrice: '200', quantity: '2' }],
    }))

    expect(r.materialsCost.toString()).toBe('400')
    expect(r.materials[0]!.lineCost.toString()).toBe('1200')
  })

  it('usa monto fijo por unidad y sigue registrando horas', () => {
    const r = calculateProductionItem(item({ laborMode: 'fixed', fixedLabor: '20', hours: '2' }))
    expect(r.laborCost.toString()).toBe('20')
    expect(r.totalHours.toString()).toBe('2')
  })

  it('avisa sin bloquear si las horas totales superan las facturables', () => {
    const input = item({
      hours: '10',
      quantity: '20',
      operating: { monthlyFixedCosts: '1000', monthlyBillableHours: '100' },
    })
    expect(calculateProductionItem(input).capacityWarning).toBe(true)
    expect(validateProductionItem(input)).toEqual({})
  })
})

describe('capacityWarningText', () => {
  it('expone el texto exacto de la advertencia de capacidad', () => {
    expect(capacityWarningText()).toBe('Este trabajo supera tu capacidad mensual; revisa los gastos fijos o las horas facturables.')
  })
})

describe('validateProductionItem', () => {
  it('valida líneas con ids estables, no índices', () => {
    const errors = validateProductionItem(item({
      materials: [{ id: 'mX', name: 'Tela', unitPrice: '', quantity: '1' }],
    }))
    expect(errors['materials.mX.unitPrice']).toBeDefined()
    expect(errors['materials.0.unitPrice']).toBeUndefined()
  })

  it('rechaza horas y tarifas no numéricas', () => {
    const errors = validateProductionItem(item({ hours: 'abc', hourlyRate: 'xyz', fixedLabor: 'abc', laborMode: 'fixed' }))
    expect(errors.hours).toBeDefined()
    expect(errors.fixedLabor).toBeDefined()
  })

  it('ignora líneas vacías y exige importe cuando hay nombre', () => {
    expect(validateProductionItem(item({
      materials: [{ id: 'm1', name: '', unitPrice: '', quantity: '' }],
    }))).toEqual({})
  })
})
