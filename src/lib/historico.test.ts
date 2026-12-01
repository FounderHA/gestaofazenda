import { describe, expect, it } from 'vitest'
import { reais } from '@/lib/financas'
import { descrever } from '@/lib/historico'

const linha = (p: Partial<Parameters<typeof descrever>[0]>) => ({
  source: 'dado',
  id: 1,
  occurred_at: '2026-11-30T12:00:00Z',
  user_id: 'u1',
  farm_id: 'f1',
  table_name: null,
  operation: 'INSERT',
  old_data: null,
  new_data: null,
  event_type: null,
  details: null,
  ...p,
})

const nomes = new Map([
  ['u1', 'Ana'],
  ['f1', 'Fazenda Teste'],
  ['i1', 'Ração 22%'],
  ['c1', 'Energia'],
  ['c2', 'Impostos'],
])

describe('histórico', () => {
  it('descreve leite e estoque', () => {
    const leite = descrever(
      linha({
        table_name: 'milk_entries',
        new_data: { kind: 'producao', liters: 320.5, occurred_on: '2026-11-30' },
      }),
      nomes,
    )!
    expect(leite.autor).toBe('Ana')
    expect(leite.modulo).toBe('leite')
    expect(leite.texto).toBe('lançou produção de leite: 320,5 L (dia 30/11/2026)')

    const saida = descrever(
      linha({
        table_name: 'stock_movements',
        new_data: { kind: 'saida', item_id: 'i1', quantity: -25, notes: 'Trato' },
      }),
      nomes,
    )!
    expect(saida.texto).toBe('registrou saída de Ração 22%: −25')
    expect(saida.nota).toBe('Trato')
  })

  it('descreve os materiais da atividade', () => {
    const incluiu = descrever(
      linha({
        table_name: 'task_materials',
        new_data: { task_id: 't1', stock_item_id: 'i1', quantity: 200 },
      }),
      new Map([...nomes, ['t1', '“Comprar sal”']]),
    )!
    expect(incluiu.modulo).toBe('atividades')
    expect(incluiu.texto).toBe('incluiu o material Ração 22% (200) em “Comprar sal”')

    const removeu = descrever(
      linha({
        table_name: 'task_materials',
        operation: 'DELETE',
        old_data: { task_id: 't1', description: 'Grampos', quantity: 2 },
      }),
      new Map([...nomes, ['t1', '“Comprar sal”']]),
    )!
    expect(removeu.texto).toBe('removeu o material Grampos de “Comprar sal”')

    const comprou = descrever(
      linha({
        table_name: 'task_materials',
        operation: 'UPDATE',
        old_data: { task_id: 't1', description: 'Grampos', quantity: 2, provided_at: null },
        new_data: { task_id: 't1', description: 'Grampos', quantity: 2, provided_at: '2026-12-01T10:00:00Z' },
      }),
      new Map([...nomes, ['t1', '“Comprar sal”']]),
    )!
    expect(comprou.texto).toBe('marcou como comprado o material Grampos de “Comprar sal”')

    const estoque = descrever(
      linha({
        table_name: 'stock_items',
        operation: 'UPDATE',
        old_data: { name: 'Ração', quantity: 10 },
        new_data: { name: 'Ração', quantity: 5 },
      }),
      nomes,
    )
    expect(estoque).toBeNull()
  })

  it('mostra o que mudou e a exclusão com motivo', () => {
    const antes = {
      description: 'Luz',
      amount: 100,
      category_id: 'c1',
      deleted_at: null,
      deleted_reason: null,
    }
    const alterou = descrever(
      linha({
        table_name: 'expenses',
        operation: 'UPDATE',
        old_data: antes,
        new_data: { ...antes, amount: 120, category_id: 'c2' },
      }),
      nomes,
    )!
    expect(alterou.texto).toBe('alterou a despesa “Luz”')
    expect(alterou.mudancas).toEqual([
      { campo: 'Valor', antes: reais(100), depois: reais(120) },
      { campo: 'Categoria', antes: 'Energia', depois: 'Impostos' },
    ])

    const excluiu = descrever(
      linha({
        table_name: 'expenses',
        operation: 'UPDATE',
        old_data: antes,
        new_data: { ...antes, deleted_at: '2026-11-30T12:00:00Z', deleted_reason: 'Em dobro' },
      }),
      nomes,
    )!
    expect(excluiu.texto).toBe('excluiu a despesa “Luz”')
    expect(excluiu.nota).toBe('Em dobro')
    expect(excluiu.mudancas).toEqual([])
  })

  it('ignora alterações sem interesse e descreve eventos', () => {
    expect(
      descrever(
        linha({
          table_name: 'profiles',
          operation: 'UPDATE',
          old_data: { theme: 'claro' },
          new_data: { theme: 'escuro' },
        }),
        nomes,
      ),
    ).toBeNull()
    const login = descrever(linha({ source: 'evento', farm_id: null, event_type: 'login' }), nomes)!
    expect(login.texto).toBe('entrou no app')
    expect(login.modulo).toBe('acesso')
  })
})
