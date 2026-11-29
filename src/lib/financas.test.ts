import { describe, expect, it } from 'vitest'
import {
  lerValor,
  mesAtual,
  nomeMes,
  somarMeses,
  totalPorCategoria,
  totalPorMes,
  type Despesa,
} from '@/lib/financas'

const despesa = (competencia: string, categoria: string, valor: number): Despesa => ({
  id: Math.random().toString(),
  data: `${competencia}-10`,
  competencia,
  descricao: 'x',
  categoria: { id: categoria, nome: categoria },
  valor,
})

describe('finanças', () => {
  it('lê valores em reais', () => {
    expect(lerValor('1.250,50')).toBe(1250.5)
    expect(lerValor('R$ 80')).toBe(80)
    expect(lerValor('1.000')).toBe(1000)
    expect(lerValor('')).toBeNull()
  })

  it('anda pelos meses', () => {
    expect(somarMeses('2026-11', 1)).toBe('2026-12')
    expect(somarMeses('2026-12', 1)).toBe('2027-01')
    expect(somarMeses('2026-01', -1)).toBe('2025-12')
    expect(somarMeses('2026-03', -14)).toBe('2025-01')
    expect(mesAtual(new Date(2026, 10, 29))).toBe('2026-11')
  })

  it('escreve o nome do mês', () => {
    expect(nomeMes('2026-03')).toBe('março de 2026')
    expect(nomeMes('2026-03', true)).toBe('mar/26')
  })

  it('soma por categoria e por mês', () => {
    const lista = [
      despesa('2026-11', 'Energia', 100),
      despesa('2026-11', 'Mão de obra', 2000),
      despesa('2026-10', 'Energia', 50.25),
    ]
    expect(totalPorCategoria(lista).map((c) => [c.categoria.nome, c.total])).toEqual([
      ['Mão de obra', 2000],
      ['Energia', 150.25],
    ])
    expect(totalPorMes(lista).get('2026-11')).toBe(2100)
  })
})
