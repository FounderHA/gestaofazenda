import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as estoque from '@/lib/estoque'
import * as lotes from '@/lib/lotes'
import * as reproducao from '@/lib/reproducao'
import { renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/reproducao', async (original) => {
  const real = await original<typeof import('@/lib/reproducao')>()
  return { ...real, listarProtocolos: vi.fn(), salvarProtocolo: vi.fn(), obterProtocolo: vi.fn() }
})
vi.mock('@/lib/lotes', async (original) => {
  const real = await original<typeof import('@/lib/lotes')>()
  return { ...real, listarLotes: vi.fn(), listarResultados: vi.fn().mockResolvedValue([]) }
})
vi.mock('@/lib/estoque', async (original) => {
  const real = await original<typeof import('@/lib/estoque')>()
  return { ...real, listarItens: vi.fn() }
})

beforeEach(() => {
  vi.mocked(lotes.listarLotes).mockResolvedValue([
    {
      id: 'l1',
      nome: 'IATF 01/12/2026',
      modeloNome: 'IATF D0-D9-D11',
      inicio: '2026-12-01',
      status: 'ativo',
      repasse: true,
      obs: null,
      inseminador: null,
      touro: null,
      passos: [
        {
          id: 'p0',
          dia: 0,
          nome: 'Implante',
          tipo: 'passo',
          data: '2026-12-01',
          feitoEm: '2026-12-01',
          feitoPor: null,
          produtos: [],
        },
        {
          id: 'p9',
          dia: 9,
          nome: 'Retirada',
          tipo: 'passo',
          data: '2026-12-10',
          feitoEm: null,
          feitoPor: null,
          produtos: [],
        },
      ],
      vacas: [],
    },
  ])
  vi.mocked(estoque.listarItens).mockResolvedValue([])
  vi.mocked(reproducao.listarProtocolos).mockResolvedValue([
    {
      id: 'm1',
      nome: 'IATF D0-D9-D11',
      obs: null,
      repasse: true,
      diasRepasse: 7,
      diasDiagnostico: 30,
      ativo: true,
      passos: [
        { dia: 0, nome: 'Implante', ehIatf: false, produtos: [] },
        { dia: 9, nome: 'Retirada', ehIatf: false, produtos: [] },
        { dia: 11, nome: 'IATF', ehIatf: true, produtos: [] },
      ],
    },
  ])
})

describe('aba Reprodução', () => {
  it('lista os modelos com o resumo da agenda', async () => {
    renderizarApp(sessaoLogada(), '/reproducao')
    expect(await screen.findByText('IATF D0-D9-D11')).toBeInTheDocument()
    expect(screen.getByText('D0 · D9 · D11 IATF · D18 repasse · D41 diagnóstico')).toBeInTheDocument()
  })

  it('mostra o lote em andamento com o próximo passo', async () => {
    renderizarApp(sessaoLogada(), '/reproducao')
    expect(await screen.findByText('IATF 01/12/2026')).toBeInTheDocument()
    expect(screen.getByText(/D9 em 10.12 — Retirada/)).toBeInTheDocument()
  })

  it('novo modelo já vem com D0-D9-D11 e mostra a agenda; desligar o repasse tira o D18', async () => {
    vi.mocked(reproducao.salvarProtocolo).mockResolvedValue('novo')
    renderizarApp(sessaoLogada(), '/reproducao/modelos/novo')
    const agenda = (await screen.findByRole('heading', { name: 'Como fica a agenda' })).parentElement!
    expect(within(agenda).getByText('D18')).toBeInTheDocument()
    expect(within(agenda).getByText('D41')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('checkbox', { name: /Usar repasse com touro/ }))
    expect(within(agenda).queryByText('D18')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Criar modelo' }))
    expect(reproducao.salvarProtocolo).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ nome: 'IATF D0-D9-D11', repasse: false }),
      undefined,
    )
  })

  it('avisa quando nenhum passo é a IATF', async () => {
    renderizarApp(sessaoLogada(), '/reproducao/modelos/novo')
    const passo3 = await screen.findByRole('group', { name: 'Passo 3' })
    await userEvent.click(within(passo3).getByRole('button', { name: 'Remover passo 3' }))
    await userEvent.click(screen.getByRole('button', { name: 'Criar modelo' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Marque qual passo é a inseminação (IATF).')
    expect(reproducao.salvarProtocolo).not.toHaveBeenCalled()
  })
})
