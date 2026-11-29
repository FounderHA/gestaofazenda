import { describe, expect, it } from 'vitest'
import { lerNumeroBR } from './numero'

describe('lerNumeroBR', () => {
  it.each([
    ['1.000', 1000],
    ['12.500', 12500],
    ['1.250.000', 1250000],
    ['1.250,5', 1250.5],
    ['2,65', 2.65],
    ['2.65', 2.65],
    ['1.5', 1.5],
    ['0.500', 0.5],
    ['4200', 4200],
    [' 350 ', 350],
  ])('"%s" → %s', (texto, esperado) => {
    expect(lerNumeroBR(texto)).toBe(esperado)
  })

  it('vazio vira null e texto inválido vira NaN', () => {
    expect(lerNumeroBR('')).toBeNull()
    expect(lerNumeroBR(undefined)).toBeNull()
    expect(lerNumeroBR('abc')).toBeNaN()
  })
})
