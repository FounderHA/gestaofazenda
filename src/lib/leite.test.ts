import { describe, expect, it } from 'vitest'
import { estimativa, historicoDiario, producaoPorDia, valorCorrigido, type Lancamento } from './leite'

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
    const base = { obs: null, autor: null, em: '', corrigeId: null }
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

describe('correção de produção', () => {
  const base = { obs: null, autor: null, em: '', corrigeId: null }
  const errada: Lancamento = { ...base, id: 'p1', tipo: 'producao', litros: 1000, data: '2026-12-02' }
  const lista: Lancamento[] = [
    errada,
    { ...base, id: 'c1', tipo: 'correcao', litros: -900, data: '2026-12-02', corrigeId: 'p1' },
    { ...base, id: 'p2', tipo: 'producao', litros: 50, data: '2026-12-02' },
  ]

  it('a produção do dia já vem corrigida', () => {
    expect(producaoPorDia(lista).get('2026-12-02')).toBe(150)
  })
  it('valor atual da produção = lançado + correções dela', () => {
    expect(valorCorrigido(lista, errada)).toBe(100)
    expect(valorCorrigido(lista, lista[2])).toBe(50)
  })
  it('histórico diário: n dias até hoje, com a estimativa', () => {
    const dias = historicoDiario(
      lista,
      [{ situacao: 'na_fazenda', leite: 10 }],
      [3],
      3,
      new Date(2026, 11, 3),
    )
    expect(dias).toEqual([
      { iso: '2026-12-01', litros: 0, estimado: 0 },
      { iso: '2026-12-02', litros: 150, estimado: 10 },
      { iso: '2026-12-03', litros: 0, estimado: 0 },
    ])
  })
})
