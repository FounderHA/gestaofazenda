import { describe, expect, it } from 'vitest'
import {
  agendaDoModelo,
  modeloSugerido,
  problemaDoModelo,
  resumoDoModelo,
  type DadosProtocolo,
} from '@/lib/reproducao'

const passos = [
  { dia: 9, nome: 'Retirar implante', ehIatf: false, produtos: [] },
  { dia: 0, nome: 'Colocar implante', ehIatf: false, produtos: [] },
  { dia: 11, nome: 'IATF', ehIatf: true, produtos: [] },
]

describe('agendaDoModelo', () => {
  it('ordena os passos e soma repasse e diagnóstico a partir da IATF', () => {
    const agenda = agendaDoModelo({ passos, repasse: true, diasRepasse: 7, diasDiagnostico: 30 })
    expect(agenda.map((i) => [i.dia, i.tipo])).toEqual([
      [0, 'passo'],
      [9, 'passo'],
      [11, 'iatf'],
      [18, 'repasse'],
      [41, 'diagnostico'],
    ])
    expect(agenda.at(-1)?.rotulo).toBe('Tirar o touro e diagnóstico')
  })

  it('sem repasse, vai direto ao diagnóstico', () => {
    const agenda = agendaDoModelo({ passos, repasse: false, diasRepasse: null, diasDiagnostico: 30 })
    expect(agenda.map((i) => i.tipo)).toEqual(['passo', 'passo', 'iatf', 'diagnostico'])
    expect(agenda.at(-1)?.rotulo).toBe('Diagnóstico de prenhez')
  })

  it('monta o resumo de uma linha', () => {
    expect(resumoDoModelo({ passos, repasse: true, diasRepasse: 7, diasDiagnostico: 30 })).toBe(
      'D0 · D9 · D11 IATF · D18 repasse · D41 diagnóstico',
    )
  })
})

describe('problemaDoModelo', () => {
  const base = (): DadosProtocolo => modeloSugerido()

  it('aceita o modelo sugerido', () => {
    expect(problemaDoModelo(base())).toBeNull()
  })

  it('exige exatamente uma IATF, no último passo', () => {
    const d = base()
    d.passos[2].ehIatf = false
    expect(problemaDoModelo(d)).toMatch(/IATF/)
    d.passos[1].ehIatf = true
    expect(problemaDoModelo(d)).toBe('A IATF precisa ser o último passo.')
  })

  it('recusa dias repetidos ou inválidos', () => {
    const d = base()
    d.passos[1].dia = '0'
    expect(problemaDoModelo(d)).toBe('Dois passos não podem cair no mesmo dia.')
    d.passos[1].dia = 'nove'
    expect(problemaDoModelo(d)).toMatch(/número de 0 a 60/)
  })

  it('confere produto e dose', () => {
    const d = base()
    d.passos[0].produtos = [{ itemId: '', dose: '1' }]
    expect(problemaDoModelo(d)).toBe('Escolha o produto em D0.')
    d.passos[0].produtos = [{ itemId: 'a', dose: '0' }]
    expect(problemaDoModelo(d)).toBe('Informe a dose por vaca em D0.')
    d.passos[0].produtos = [{ itemId: 'a', dose: '2,5' }]
    expect(problemaDoModelo(d)).toBeNull()
  })

  it('repasse precisa vir antes do diagnóstico', () => {
    const d = base()
    d.diasRepasse = '30'
    expect(problemaDoModelo(d)).toBe('O repasse precisa começar antes do diagnóstico.')
    d.repasse = false
    expect(problemaDoModelo(d)).toBeNull()
  })
})
