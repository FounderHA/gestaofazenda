import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as atividades from '@/lib/atividades'
import { renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/atividades', async (original) => {
  const real = await original<typeof import('@/lib/atividades')>()
  return { ...real, obterAtividade: vi.fn(), registrar: vi.fn(), registrarExecucao: vi.fn() }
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
