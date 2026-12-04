import { describe, expect, it } from 'vitest'
import {
  agendaComDatas,
  calcularTaxas,
  resumoDoLote,
  taxa,
  type LinhaResultado,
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

describe('resultados', () => {
  const linha = (x: Partial<LinhaResultado>): LinhaResultado => ({
    loteId: 'l1',
    loteNome: 'Lote 1',
    inicio: '2026-12-01',
    inseminador: 'João',
    semen: { id: 's1', codigo: 'GIR-1', touro: 'Radar' },
    touro: { id: 't1', codigo: 'TOURO01', nome: 'Trovão' },
    comTouro: false,
    resultado: 'vazia',
    ...x,
  })

  it('taxa arredonda e não divide por zero', () => {
    expect(taxa({ prenhas: 2, total: 3 })).toBe(67)
    expect(taxa({ prenhas: 0, total: 0 })).toBe(0)
  })

  it('resumo do lote ignora vacas que saíram', () => {
    expect(
      resumoDoLote([
        { diagnostico: 'iatf', saiuEm: null },
        { diagnostico: 'touro', saiuEm: null },
        { diagnostico: 'vazia', saiuEm: null },
        { diagnostico: null, saiuEm: '2026-12-12' },
      ]),
    ).toEqual({ total: 3, iatf: 1, touro: 1, vazias: 1, prenhas: 2 })
  })

  it('sêmen e inseminador contam só a IATF; touro conta quem ficou com ele e não pegou a IATF', () => {
    const t = calcularTaxas([
      linha({ resultado: 'iatf', comTouro: true }),
      linha({ resultado: 'touro', comTouro: true }),
      linha({ resultado: 'vazia', comTouro: true }),
      linha({ resultado: 'iatf', semen: { id: 's2', codigo: 'HOL-1', touro: 'Supremo' }, inseminador: null }),
    ])
    expect(t.geral).toEqual({ total: 4, iatf: 2, touro: 1 })
    expect(t.porLote).toEqual([{ chave: 'l1', rotulo: 'Lote 1', prenhas: 3, total: 4 }])
    expect(t.porSemen.map((x) => [x.rotulo, x.prenhas, x.total])).toEqual([
      ['GIR-1 — Radar', 1, 3],
      ['HOL-1 — Supremo', 1, 1],
    ])
    expect(t.porInseminador.map((x) => [x.rotulo, x.prenhas, x.total])).toEqual([
      ['João', 1, 3],
      ['Não informado', 1, 1],
    ])
    expect(t.porTouro).toEqual([{ chave: 't1', rotulo: 'TOURO0-1 — Trovão', prenhas: 1, total: 2 }])
  })
})
