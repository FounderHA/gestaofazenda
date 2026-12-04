import { fireEvent, screen } from '@testing-library/react'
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
    listarProducao: vi.fn(),
    lancar: vi.fn(),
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
  vi.mocked(leite.listarProducao).mockResolvedValue([PRODUCAO])
  vi.mocked(leite.lancar).mockResolvedValue(undefined)
  vi.mocked(leite.obterDiasOrdenha).mockResolvedValue([0, 1, 2, 3, 4, 5, 6])
  vi.mocked(leite.corrigirProducao).mockResolvedValue(undefined)
  vi.mocked(rebanho.listarAnimais).mockResolvedValue([])
})

describe('aba Leite', () => {
  it('fazenda sem tanque: não mostra Ajuste nem montante', async () => {
    const semTanque = { ...FAZENDA_A, tanque: false }
    renderizarApp(sessaoLogada({ fazendas: [semTanque], fazendaAtiva: semTanque }), '/leite')
    expect(await screen.findByRole('form', { name: 'Lançar produção' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Zerar' })).not.toBeInTheDocument()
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

  it('lança a produção de hoje direto, sem abrir nada', async () => {
    renderizarApp(sessaoLogada(), '/leite')
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText('Total retirado (litros)'), '100')
    await user.click(screen.getByRole('button', { name: 'Salvar produção de hoje' }))
    expect(leite.lancar).toHaveBeenCalledWith('f1', {
      tipo: 'producao',
      litros: '100',
      aumentar: true,
      data: leite.hojeISO(),
      obs: '',
    })
    expect(await screen.findByRole('status')).toHaveTextContent('Produção de 100 L lançada hoje.')
    expect(screen.getByLabelText('Total retirado (litros)')).toHaveValue('')
  })

  it('o gráfico começa nos últimos 30 dias e aceita outro período', async () => {
    renderizarApp(sessaoLogada(), '/leite')
    const padrao = leite.periodoPadrao()
    const inicio = await screen.findByLabelText('Data inicial')
    expect(inicio).toHaveValue(padrao.inicio)
    expect(screen.getByLabelText('Data final')).toHaveValue(padrao.fim)
    expect(screen.getByText(`1 de 30`)).toBeInTheDocument()

    const novo = leite.somarDias(padrao.fim, -59)
    fireEvent.change(inicio, { target: { value: novo } })
    expect(await screen.findByText('1 de 60')).toBeInTheDocument()
    expect(leite.listarProducao).toHaveBeenLastCalledWith('f1', { inicio: novo, fim: padrao.fim })
    fireEvent.click(screen.getByRole('button', { name: 'Últimos 30 dias' }))
    expect(await screen.findByText('1 de 30')).toBeInTheDocument()
  })
})
