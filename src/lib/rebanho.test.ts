import { describe, expect, it } from 'vitest'
import { dataBR, idade, rotuloAnimal } from '@/lib/rebanho'

describe('idade', () => {
  const hoje = new Date(2026, 10, 28) // 28/11/2026
  it('anos e meses', () => {
    expect(idade('2019-03-10', hoje)).toBe('7 anos e 8 meses')
    expect(idade('2025-11-28', hoje)).toBe('1 ano')
    expect(idade('2024-10-29', hoje)).toBe('2 anos')
  })
  it('só meses ou dias para bezerros', () => {
    expect(idade('2026-09-01', hoje)).toBe('2 meses')
    expect(idade('2026-10-28', hoje)).toBe('1 mês')
    expect(idade('2026-11-16', hoje)).toBe('12 dias')
    expect(idade('2026-11-27', hoje)).toBe('1 dia')
  })
  it('sem data', () => expect(idade(null, hoje)).toBeNull())
})

describe('formatação', () => {
  it('data no padrão brasileiro', () => expect(dataBR('2019-03-10')).toBe('10/03/2019'))
  it('rótulo do animal', () => {
    expect(rotuloAnimal({ nome: 'Mimosa', marcacao: '101' })).toBe('Mimosa')
    expect(rotuloAnimal({ nome: null, marcacao: '101' })).toBe('Nº 101')
    expect(rotuloAnimal({ nome: null, marcacao: null })).toBe('Sem nome')
  })
})

describe('idade de recém-nascido', () => {
  it('no dia do nascimento', () => expect(idade('2026-11-28', new Date(2026, 10, 28))).toBe('recém-nascido'))
})
