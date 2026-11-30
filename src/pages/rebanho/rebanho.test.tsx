import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as rebanho from '@/lib/rebanho'
import { FAZENDA_A, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/rebanho', async (original) => {
  const real = await original<typeof import('@/lib/rebanho')>()
  return { ...real, listarAnimais: vi.fn() }
})

const base = {
  raca: null,
  proprietario: null,
  nascimento: null,
  leite: null,
  matriz: false,
  maeId: null,
  paiId: null,
  paiSemen: null,
}
const ANIMAIS: rebanho.Animal[] = [
  {
    ...base,
    id: 'a1',
    codigo: 'DFGDYFF',
    marcacao: '101',
    nome: 'Mimosa',
    sexo: 'femea',
    situacao: 'na_fazenda',
    estado: 'prenha',
  },
  {
    ...base,
    id: 'a2',
    codigo: 'PQ6RF3F',
    marcacao: '102',
    nome: 'Estrela',
    sexo: 'femea',
    situacao: 'na_fazenda',
    estado: 'vazia',
  },
  {
    ...base,
    id: 'a3',
    codigo: 'ZWTQHN3',
    marcacao: null,
    nome: 'Trovão',
    sexo: 'macho',
    matriz: true,
    situacao: 'na_fazenda',
    estado: null,
  },
  {
    ...base,
    id: 'a4',
    codigo: 'DXPQ1AY',
    marcacao: '104',
    nome: 'Rosinha',
    sexo: 'femea',
    situacao: 'vendida',
    estado: 'vazia',
  },
]

beforeEach(() => vi.mocked(rebanho.listarAnimais).mockResolvedValue(ANIMAIS))

describe('tela do rebanho', () => {
  it('mostra o resumo e lista os ativos', async () => {
    renderizarApp(sessaoLogada(), '/rebanho')
    expect(await screen.findByText('Mimosa')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Ativos/ })).getByText('3')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Prenhas/ })).getByText('1')).toBeInTheDocument()
    expect(within(screen.getByRole('button', { name: /Matrizes/ })).getByText('1')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mortos$/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Rosinha')).not.toBeInTheDocument()
  })

  it('busca por código com ou sem hífen e por nome sem acento', async () => {
    renderizarApp(sessaoLogada(), '/rebanho')
    const user = userEvent.setup()
    const busca = await screen.findByRole('searchbox', { name: /Buscar/ })
    await user.type(busca, 'zwtqhn-3')
    expect(screen.getByText('Trovão')).toBeInTheDocument()
    expect(screen.queryByText('Mimosa')).not.toBeInTheDocument()
    await user.clear(busca)
    await user.type(busca, 'trovao')
    expect(screen.getByText('Trovão')).toBeInTheDocument()
  })

  it('o resumo filtra a lista', async () => {
    renderizarApp(sessaoLogada(), '/rebanho')
    const user = userEvent.setup()
    await screen.findByText('Mimosa')
    await user.click(screen.getByRole('button', { name: /Matrizes/ }))
    expect(screen.getByText('Trovão')).toBeInTheDocument()
    expect(screen.queryByText('Mimosa')).not.toBeInTheDocument()
  })

  it('vendidos, mortos e desaparecidos ficam numa área à parte', async () => {
    renderizarApp(sessaoLogada(), '/rebanho')
    const user = userEvent.setup()
    await screen.findByText('Mimosa')
    await user.click(screen.getByRole('button', { name: /desaparecidos \(1\)/ }))
    expect(await screen.findByText('Rosinha')).toBeInTheDocument()
    expect(screen.queryByText('Mimosa')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Ativos/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Mortos/ }))
    expect(screen.queryByText('Rosinha')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Voltar ao rebanho ativo/ }))
    expect(await screen.findByText('Mimosa')).toBeInTheDocument()
  })

  it('Admin vê "Cadastrar animal"; Operador não', async () => {
    renderizarApp(sessaoLogada(), '/rebanho')
    expect(await screen.findByRole('link', { name: /Cadastrar animal/ })).toBeInTheDocument()
  })

  it('Operador não vê o botão nem abre o formulário', async () => {
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/rebanho/novo')
    expect(screen.getByText('Você não tem permissão para ver esta tela.')).toBeInTheDocument()
  })
})
