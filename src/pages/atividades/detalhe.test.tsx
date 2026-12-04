import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as atividades from '@/lib/atividades'
import * as materiais from '@/lib/materiais'
import { FAZENDA_A, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/atividades', async (original) => {
  const real = await original<typeof import('@/lib/atividades')>()
  return { ...real, obterAtividade: vi.fn(), registrar: vi.fn(), registrarExecucao: vi.fn() }
})

vi.mock('@/lib/materiais', async (original) => {
  const real = await original<typeof import('@/lib/materiais')>()
  return {
    ...real,
    listarMateriais: vi.fn().mockResolvedValue([
      {
        id: 'm1',
        itemId: 'i1',
        nome: 'Arame',
        quantidade: 50,
        unidade: 'm',
        unidadeId: null,
        saldo: 30,
        comprado: false,
        criadoPor: 'outro',
      },
    ]),
    incluirMateriais: vi.fn().mockResolvedValue(undefined),
    marcarComprado: vi.fn().mockResolvedValue(undefined),
  }
})

vi.mock('@/lib/estoque', async (original) => {
  const real = await original<typeof import('@/lib/estoque')>()
  return {
    ...real,
    listarItens: vi.fn().mockResolvedValue([]),
    listarUnidades: vi.fn().mockResolvedValue([]),
  }
})

const ATIVIDADE: atividades.Atividade = {
  id: 't1',
  titulo: 'Consertar a cerca',
  descricao: null,
  prioridade: 'media',
  prazo: null,
  status: 'pendente',
  motivoCancelamento: null,
  responsavel: null,
  animal: null,
  criadaPor: null,
  criadaEm: '2026-11-30T10:00:00Z',
}

beforeEach(() => {
  vi.mocked(atividades.obterAtividade).mockResolvedValue({ atividade: ATIVIDADE, registros: [] })
  vi.mocked(atividades.registrarExecucao).mockResolvedValue(0)
  vi.mocked(atividades.registrar).mockResolvedValue(undefined)
})

async function abrirRegistro() {
  renderizarApp(sessaoLogada(), '/atividades/t1')
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /Registrar execução/ }))
  await user.type(screen.getByLabelText('O que foi feito'), 'Troquei 3 mourões')
  return user
}

describe('ordem da tela', () => {
  it('"O que fazer agora" (registrar execução, cancelar) vem antes dos materiais', async () => {
    renderizarApp(sessaoLogada(), '/atividades/t1')
    const acoes = await screen.findByRole('heading', { name: 'O que fazer agora' })
    const materiais = screen.getByRole('heading', { name: /Materiais necessários/ })
    expect(acoes.compareDocumentPosition(materiais) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('button', { name: /Registrar execução/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Cancelar atividade/ })).toBeInTheDocument()
  })
})

describe('materiais', () => {
  it('lista os materiais e avisa quando o estoque não basta', async () => {
    renderizarApp(sessaoLogada(), '/atividades/t1')
    expect(await screen.findByText('Arame')).toBeInTheDocument()
    expect(screen.getByText('50 m')).toBeInTheDocument()
    expect(screen.getByText(/No estoque: 30 m \(não é suficiente\)/)).toBeInTheDocument()
    expect(screen.getByText('Falta comprar')).toBeInTheDocument()
  })

  it('Operador aponta material que falta, mas não marca como comprado', async () => {
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/atividades/t1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Apontar material que falta/ }))
    expect(screen.queryByRole('button', { name: /Marcar como comprado/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remover Arame/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Nome do material'), 'Grampos')
    await user.type(screen.getByLabelText('Quantidade'), '2')
    await user.click(screen.getByRole('button', { name: /Salvar materiais/ }))
    expect(materiais.incluirMateriais).toHaveBeenCalledWith('f1', 't1', [
      { itemId: '', descricao: 'Grampos', unidadeId: '', quantidade: '2' },
    ])
  })

  it('inclui materiais na lista antes de salvar', async () => {
    renderizarApp(sessaoLogada(), '/atividades/t1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Apontar material que falta/ }))
    expect(screen.getByText('Nenhum material na lista ainda.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /Adicionar à lista/ }))
    expect(screen.getByRole('alert')).toHaveTextContent('Escolha o item do estoque ou escreva o material.')
    await user.type(screen.getByLabelText('Nome do material'), 'Grampos')
    await user.type(screen.getByLabelText('Quantidade'), '2')
    await user.click(screen.getByRole('button', { name: /Adicionar à lista/ }))
    expect(screen.getByLabelText('Nome do material')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Tirar Grampos da lista' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Nome do material'), 'Pregos')
    await user.type(screen.getByLabelText('Quantidade'), '1')
    await user.click(screen.getByRole('button', { name: /Adicionar à lista/ }))
    await user.click(screen.getByRole('button', { name: 'Tirar Grampos da lista' }))
    await user.click(screen.getByRole('button', { name: /Salvar materiais/ }))
    expect(materiais.incluirMateriais).toHaveBeenCalledWith('f1', 't1', [
      { itemId: '', descricao: 'Pregos', unidadeId: '', quantidade: '1' },
    ])
  })

  it('Admin marca o material como comprado', async () => {
    renderizarApp(sessaoLogada(), '/atividades/t1')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /Marcar como comprado/ }))
    expect(materiais.marcarComprado).toHaveBeenCalledWith('m1', true)
  })
})

describe('registrar execução', () => {
  it('não tem mais o botão "Marcar como concluída"', async () => {
    renderizarApp(sessaoLogada(), '/atividades/t1')
    expect(await screen.findByRole('button', { name: /Registrar execução/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Marcar como concluída/ })).not.toBeInTheDocument()
  })

  it('só salva depois de escolher como ficou', async () => {
    const user = await abrirRegistro()
    const salvar = screen.getByRole('button', { name: 'Salvar' })
    expect(salvar).toBeDisabled()
    await user.click(screen.getByLabelText(/Em andamento/))
    expect(salvar).toBeEnabled()
    await user.click(salvar)
    expect(atividades.registrarExecucao).toHaveBeenCalledWith(
      'f1',
      't1',
      'Troquei 3 mourões',
      [],
      expect.any(Function),
    )
    expect(atividades.registrar).not.toHaveBeenCalled()
  })

  it('"Concluída" registra a execução e marca como concluída', async () => {
    const user = await abrirRegistro()
    await user.click(screen.getByLabelText(/Concluída/))
    await user.click(screen.getByRole('button', { name: 'Salvar' }))
    expect(atividades.registrarExecucao).toHaveBeenCalled()
    expect(atividades.registrar).toHaveBeenCalledWith('f1', 't1', 'conclusao')
  })
})
