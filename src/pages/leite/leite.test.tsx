import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as leite from '@/lib/leite'
import * as rebanho from '@/lib/rebanho'
import { FAZENDA_A, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/leite', async (original) => {
  const real = await original<typeof import('@/lib/leite')>()
  return {
    ...real,
    obterMontante: vi.fn(),
    listarLancamentos: vi.fn(),
    obterDiasOrdenha: vi.fn(),
    corrigirProducao: vi.fn(),
  }
})
vi.mock('@/lib/rebanho', async (original) => {
  const real = await original<typeof import('@/lib/rebanho')>()
  return { ...real, listarAnimais: vi.fn() }
})

const PRODUCAO: leite.Lancamento = {
  id: 'p1',
  tipo: 'producao',
  litros: 1000,
  data: leite.hojeISO(),
  obs: null,
  autor: 'Ana',
  em: new Date().toISOString(),
  corrigeId: null,
}

beforeEach(() => {
  vi.mocked(leite.obterMontante).mockResolvedValue(1000)
  vi.mocked(leite.listarLancamentos).mockResolvedValue([PRODUCAO])
  vi.mocked(leite.obterDiasOrdenha).mockResolvedValue([0, 1, 2, 3, 4, 5, 6])
  vi.mocked(leite.corrigirProducao).mockResolvedValue(undefined)
  vi.mocked(rebanho.listarAnimais).mockResolvedValue([])
})

describe('aba Leite', () => {
  it('fazenda sem tanque: não mostra Ajuste nem montante', async () => {
    const semTanque = { ...FAZENDA_A, tanque: false }
    renderizarApp(sessaoLogada({ fazendas: [semTanque], fazendaAtiva: semTanque }), '/leite')
    expect(await screen.findByRole('button', { name: 'Lançar produção' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ajuste' })).not.toBeInTheDocument()
    expect(screen.queryByText('Montante no tanque')).not.toBeInTheDocument()
  })

  it('fazenda com tanque: Admin vê o Ajuste', async () => {
    renderizarApp(sessaoLogada(), '/leite')
    expect(await screen.findByRole('button', { name: 'Ajuste' })).toBeInTheDocument()
  })

  it('Admin corrige uma produção lançada errada', async () => {
    renderizarApp(sessaoLogada(), '/leite')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Corrigir produção de/ }))
    await user.type(screen.getByLabelText(/Valor certo/), '100')
    await user.click(screen.getByRole('button', { name: 'Salvar correção' }))
    expect(leite.corrigirProducao).toHaveBeenCalledWith('f1', PRODUCAO, 1000, '100')
  })

  it('Operador não vê o botão Corrigir', async () => {
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/leite')
    await screen.findByText('Histórico da produção')
    expect(screen.queryByRole('button', { name: /Corrigir produção/ })).not.toBeInTheDocument()
  })

  it('o gráfico troca entre 7, 30 e 60 dias', async () => {
    renderizarApp(sessaoLogada(), '/leite')
    const user = userEvent.setup()
    expect(await screen.findByRole('group', { name: 'Produção dos últimos 7 dias' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: '60 dias' }))
    expect(screen.getByRole('group', { name: 'Produção dos últimos 60 dias' })).toBeInTheDocument()
    expect(screen.getByText('1 de 60')).toBeInTheDocument()
  })
})
