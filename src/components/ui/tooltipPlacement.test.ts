import { describe, expect, it } from 'vitest'
import { chooseTooltipPlacement, clampTooltipLeft, preferTooltipPlacement } from './tooltipPlacement'

describe('preferTooltipPlacement', () => {
  it('abre arriba cuando el botón está cerca del borde inferior', () => {
    expect(preferTooltipPlacement(820, 851)).toBe('top')
  })

  it('abre abajo cuando hay espacio suficiente', () => {
    expect(preferTooltipPlacement(300, 851)).toBe('bottom')
  })

  it('mantiene el tooltip dentro del viewport a 320 px', () => {
    expect(clampTooltipLeft(16, 48, 224, 320)).toBe(8)
    expect(clampTooltipLeft(248, 48, 224, 320)).toBe(88)
    expect(clampTooltipLeft(150, 48, 224, 320)).toBe(62)
  })

  it('aplica el umbral de 132 px con la altura estimada por defecto', () => {
    expect(preferTooltipPlacement(851 - 131, 851)).toBe('top')
    expect(preferTooltipPlacement(851 - 133, 851)).toBe('bottom')
  })
})

describe('chooseTooltipPlacement', () => {
  it('abre arriba cuando el lado de abajo solapa los controles vecinos', () => {
    expect(chooseTooltipPlacement({
      buttonTop: 219,
      buttonBottom: 267,
      viewportWidth: 320,
      viewportHeight: 640,
      tooltipHeight: 65,
      avoid: { top: 297, bottom: 345 },
    })).toBe('top')
    expect(chooseTooltipPlacement({
      buttonTop: 321,
      buttonBottom: 369,
      viewportWidth: 390,
      viewportHeight: 844,
      tooltipHeight: 65,
      avoid: { top: 341, bottom: 389 },
    })).toBe('top')
  })

  it('abre abajo cuando el que solapa es el lado de arriba', () => {
    expect(chooseTooltipPlacement({
      buttonTop: 400,
      buttonBottom: 448,
      viewportWidth: 768,
      viewportHeight: 1024,
      tooltipHeight: 65,
      avoid: { top: 320, bottom: 390 },
    })).toBe('bottom')
  })

  it('cae al espacio del viewport cuando no hay rect a evitar', () => {
    expect(chooseTooltipPlacement({
      buttonTop: 10,
      buttonBottom: 58,
      viewportWidth: 320,
      viewportHeight: 640,
      tooltipHeight: 65,
    })).toBe('bottom')
    expect(chooseTooltipPlacement({
      buttonTop: 950,
      buttonBottom: 998,
      viewportWidth: 768,
      viewportHeight: 1024,
      tooltipHeight: 65,
    })).toBe('top')
  })

  it('respeta el lado preferido de la barra cuando no solapa', () => {
    expect(chooseTooltipPlacement({
      buttonTop: 400,
      buttonBottom: 448,
      viewportWidth: 390,
      viewportHeight: 844,
      tooltipHeight: 85,
      preferredSide: 'top',
    })).toBe('top')
    expect(chooseTooltipPlacement({
      buttonTop: 10,
      buttonBottom: 58,
      viewportWidth: 390,
      viewportHeight: 844,
      tooltipHeight: 85,
      preferredSide: 'top',
    })).toBe('bottom')
  })
})
