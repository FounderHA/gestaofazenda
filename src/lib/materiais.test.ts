import { describe, expect, it } from 'vitest'
import {
  comRascunho,
  faltasPorAtividade,
  itensEmFalta,
  LINHA_VAZIA,
  paraLinha,
  textoQuantidade,
  validarLinhas,
  type Material,
} from '@/lib/materiais'

const arame: Material = {
  id: 'm1',
  itemId: 'i1',
  nome: 'Arame',
  quantidade: 50,
  unidade: 'm',
  unidadeId: null,
  saldo: 80,
  comprado: false,
  criadoPor: null,
}

describe('materiais', () => {
  it('mostra a quantidade com e sem unidade', () => {
    expect(textoQuantidade(arame)).toBe('50 m')
    expect(textoQuantidade({ quantidade: 2.5, unidade: null })).toBe('2,5')
  })

  it('valida as linhas do formulário', () => {
    const ok = { itemId: 'i1', descricao: '', unidadeId: '', quantidade: '1.000' }
    expect(validarLinhas([ok])).toBeNull()
    expect(validarLinhas([{ ...ok, itemId: '' }])).toMatch(/Escolha o item/)
    expect(validarLinhas([{ ...ok, quantidade: '' }])).toMatch(/quantidade/)
    expect(validarLinhas([{ ...ok, quantidade: 'abc' }])).toMatch(/quantidade/)
    expect(validarLinhas([{ ...ok, quantidade: '0' }])).toMatch(/quantidade/)
  })

  it('aponta o item cujo saldo não cobre a soma das atividades', () => {
    const outra = { ...arame, id: 'm2', quantidade: 40 }
    expect(itensEmFalta([arame])).toEqual(new Set())
    expect(itensEmFalta([arame, outra])).toEqual(new Set(['i1']))
  })

  it('volta o material salvo para a linha do formulário', () => {
    expect(paraLinha({ ...arame, quantidade: 1250.5 })).toEqual({
      id: 'm1',
      itemId: 'i1',
      descricao: '',
      unidadeId: '',
      quantidade: '1.250,5',
    })
  })

  it('conta os materiais que faltam por atividade', () => {
    const pendente = (id: string, atividade: string) => ({
      ...arame,
      id,
      atividade: { id: atividade, titulo: '' },
    })
    const mapa = faltasPorAtividade([pendente('m1', 't1'), pendente('m2', 't1'), pendente('m3', 't2')])
    expect(mapa.get('t1')?.map((m) => m.id)).toEqual(['m1', 'm2'])
    expect(mapa.get('t2')).toHaveLength(1)
    expect(mapa.get('t3')).toBeUndefined()
  })

  it('o que foi digitado e não adicionado entra ao salvar', () => {
    const grampos = { ...LINHA_VAZIA, descricao: 'Grampos', quantidade: '2' }
    expect(comRascunho([], LINHA_VAZIA)).toEqual([])
    expect(comRascunho([], grampos)).toEqual([grampos])
  })
})
