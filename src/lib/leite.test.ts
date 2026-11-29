import { describe, expect, it } from 'vitest'
import { estimativa, producaoPorDia, type Lancamento } from './leite'

const animais = [
  { situacao: 'na_fazenda', leite: 20 },
  { situacao: 'na_fazenda', leite: 15.5 },
  { situacao: 'vendida', leite: 30 },
  { situacao: 'na_fazenda', leite: null },
]

describe('estimativa', () => {
  it('soma as médias dos animais ativos em dia de ordenha', () => {
    // 2026-11-30 é segunda-feira (1).
    expect(estimativa(animais, [1, 2, 3, 4, 5], new Date(2026, 10, 30))).toBe(35.5)
  })
  it('é zero quando não há ordenha no dia', () => {
    expect(estimativa(animais, [1, 2, 3, 4, 5], new Date(2026, 10, 29))).toBe(0)
  })
})

describe('producaoPorDia', () => {
  it('soma só a produção, por dia', () => {
    const base = { obs: null, autor: null, em: '' }
    const lista: Lancamento[] = [
      { ...base, id: '1', tipo: 'producao', litros: 30, data: '2026-11-28' },
      { ...base, id: '2', tipo: 'producao', litros: 32, data: '2026-11-28' },
      { ...base, id: '3', tipo: 'venda', litros: -62, data: '2026-11-28' },
      { ...base, id: '4', tipo: 'producao', litros: 60, data: '2026-11-29' },
    ]
    const mapa = producaoPorDia(lista)
    expect(mapa.get('2026-11-28')).toBe(62)
    expect(mapa.get('2026-11-29')).toBe(60)
  })
})
