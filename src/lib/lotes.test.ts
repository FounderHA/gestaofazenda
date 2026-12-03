import { describe, expect, it } from 'vitest'
import {
  agendaComDatas,
  diaSemana,
  dosesPorSemen,
  gradeDoMes,
  nomeSugerido,
  podeEntrar,
  proximoPasso,
  situacaoPasso,
  somarDias,
} from '@/lib/lotes'
import type { Animal } from '@/lib/rebanho'

describe('datas do lote', () => {
  it('soma dias atravessando mês e ano', () => {
    expect(somarDias('2026-12-01', 9)).toBe('2026-12-10')
    expect(somarDias('2026-12-01', 41)).toBe('2027-01-11')
  })
  it('dia da semana', () => {
    expect(diaSemana('2026-12-03')).toBe('qui')
  })
  it('nome sugerido', () => {
    expect(nomeSugerido('2026-12-01')).toBe('IATF 01/12/2026')
  })
})

describe('agenda do lote', () => {
  it('coloca a data em cada passo a partir do D0', () => {
    const agenda = agendaComDatas(
      {
        passos: [
          { dia: 0, nome: 'Implante', ehIatf: false, produtos: [] },
          { dia: 11, nome: 'IATF', ehIatf: true, produtos: [] },
        ],
        repasse: true,
        diasRepasse: 7,
        diasDiagnostico: 30,
      },
      '2026-12-01',
    )
    expect(agenda.map((i) => i.data)).toEqual(['2026-12-01', '2026-12-12', '2026-12-19', '2027-01-11'])
  })

  it('situação do passo em relação a hoje', () => {
    const hoje = new Date(2026, 11, 10)
    expect(situacaoPasso({ data: '2026-12-10', feitoEm: null }, hoje)).toBe('hoje')
    expect(situacaoPasso({ data: '2026-12-09', feitoEm: null }, hoje)).toBe('atrasado')
    expect(situacaoPasso({ data: '2026-12-11', feitoEm: null }, hoje)).toBe('futuro')
    expect(situacaoPasso({ data: '2026-12-01', feitoEm: '2026-12-01' }, hoje)).toBe('feito')
  })

  it('próximo passo é o primeiro não feito', () => {
    const passo = (dia: number, feitoEm: string | null) => ({
      id: String(dia),
      dia,
      nome: '',
      tipo: 'passo' as const,
      data: '',
      feitoEm,
      feitoPor: null,
      produtos: [],
    })
    expect(proximoPasso({ passos: [passo(0, '2026-12-01'), passo(9, null)] })?.dia).toBe(9)
    expect(proximoPasso({ passos: [passo(0, '2026-12-01')] })).toBeNull()
  })
})

describe('vacas do lote', () => {
  const vaca = (x: Partial<Animal>): Animal => ({
    id: 'a1',
    codigo: 'X',
    marcacao: null,
    nome: null,
    sexo: 'femea',
    matriz: true,
    raca: null,
    proprietario: null,
    nascimento: null,
    situacao: 'na_fazenda',
    estado: 'vazia',
    leite: null,
    maeId: null,
    paiId: null,
    paiSemen: null,
    ...x,
  })

  it('só fêmea na fazenda, não prenha e fora de outro lote', () => {
    expect(podeEntrar(vaca({}), new Set())).toBe(true)
    expect(podeEntrar(vaca({ estado: 'inseminada' }), new Set())).toBe(true)
    expect(podeEntrar(vaca({ estado: 'prenha' }), new Set())).toBe(false)
    expect(podeEntrar(vaca({ sexo: 'macho' }), new Set())).toBe(false)
    expect(podeEntrar(vaca({ situacao: 'vendida' }), new Set())).toBe(false)
    expect(podeEntrar(vaca({}), new Set(['a1']))).toBe(false)
  })

  it('conta as doses por sêmen', () => {
    const m = dosesPorSemen([{ semenId: 's1' }, { semenId: 's1' }, { semenId: 's2' }, { semenId: null }])
    expect([...m]).toEqual([
      ['s1', 2],
      ['s2', 1],
    ])
  })
})

describe('gradeDoMes', () => {
  it('começa no domingo e completa as semanas', () => {
    // Dezembro de 2026 começa numa terça.
    const grade = gradeDoMes(2026, 11)
    expect(grade[0]).toEqual([
      null,
      null,
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
    ])
    expect(grade.at(-1)).toEqual([
      '2026-12-27',
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      null,
      null,
    ])
    expect(grade.every((s) => s.length === 7)).toBe(true)
  })
  it('fevereiro de ano não bissexto', () => {
    expect(gradeDoMes(2027, 1).flat().filter(Boolean)).toHaveLength(28)
  })
})
