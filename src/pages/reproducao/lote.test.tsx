import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as eventos from '@/lib/eventos'
import * as lotes from '@/lib/lotes'
import { renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/lotes', async (original) => {
  const real = await original<typeof import('@/lib/lotes')>()
  return { ...real, obterLote: vi.fn(), marcarPassoFeito: vi.fn() }
})
vi.mock('@/lib/eventos', async (original) => {
  const real = await original<typeof import('@/lib/eventos')>()
  return { ...real, listarSemen: vi.fn() }
})

const vaca = (id: string, codigo: string, nome: string) => ({
  id,
  animalId: `a-${id}`,
  codigo,
  nome,
  marcacao: null,
  estado: 'vazia' as const,
  semenId: null,
  saiuEm: null,
  motivo: null,
})

beforeEach(() => {
  vi.mocked(eventos.listarSemen).mockResolvedValue([])
  vi.mocked(lotes.marcarPassoFeito).mockResolvedValue(undefined)
  vi.mocked(lotes.obterLote).mockResolvedValue({
    id: 'l1',
    nome: 'IATF 01/12/2026',
    modeloNome: 'IATF D0-D9-D11',
    inicio: '2026-12-01',
    status: 'ativo',
    repasse: true,
    obs: null,
    passos: [
      {
        id: 'p0',
        dia: 0,
        nome: 'Colocar implante',
        tipo: 'passo',
        data: '2026-12-01',
        feitoEm: null,
        feitoPor: null,
        produtos: [{ itemId: 'i1', nome: 'Benzoato', sigla: 'mL', dose: 2 }],
      },
      {
        id: 'p11',
        dia: 11,
        nome: 'IATF',
        tipo: 'iatf',
        data: '2026-12-12',
        feitoEm: null,
        feitoPor: null,
        produtos: [],
      },
    ],
    vacas: [vaca('v1', 'AAAAAAA', 'Mimosa'), vaca('v2', 'BBBBBBB', 'Estrela')],
  })
})

describe('tela do lote', () => {
  it('marca o passo como feito mostrando o que sai do estoque', async () => {
    renderizarApp(sessaoLogada(), '/reproducao/lotes/l1')
    expect(await screen.findByText('Benzoato: 2 mL × 2 = 4 mL')).toBeInTheDocument()
    // A IATF não tem botão nesta etapa.
    expect(screen.getAllByRole('button', { name: 'Marcar como feito' })).toHaveLength(1)

    await userEvent.click(screen.getByRole('button', { name: 'Marcar como feito' }))
    const janela = screen.getByRole('dialog', { name: /D0: marcar como feito/ })
    expect(within(janela).getByText('4 mL')).toBeInTheDocument()
    await userEvent.click(within(janela).getByRole('button', { name: 'Confirmar' }))
    expect(lotes.marcarPassoFeito).toHaveBeenCalledWith('p0', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/))
  })
})
