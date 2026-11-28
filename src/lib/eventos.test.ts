import { describe, expect, it } from 'vitest'
import { diasAte, dinheiro } from '@/lib/eventos'

describe('eventos', () => {
  const hoje = new Date(2026, 10, 28)
  it('conta dias até a previsão de parto', () => {
    expect(diasAte('2026-12-11', hoje)).toBe(13)
    expect(diasAte('2026-11-28', hoje)).toBe(0)
    expect(diasAte('2026-11-25', hoje)).toBe(-3)
    expect(diasAte('2027-08-18', hoje)).toBe(263)
  })
  it('formata dinheiro em reais', () => {
    expect(dinheiro(4200).replace(/\s/g, ' ')).toBe('R$ 4.200,00')
  })
})
