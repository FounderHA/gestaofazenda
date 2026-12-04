import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as eventos from '@/lib/eventos'
import * as lotes from '@/lib/lotes'
import * as reproducao from '@/lib/reproducao'
import { renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/lotes', async (original) => {
  const real = await original<typeof import('@/lib/lotes')>()
  return {
    ...real,
    obterLote: vi.fn(),
    marcarPassoFeito: vi.fn(),
    lancarIatf: vi.fn(),
    lancarDiagnostico: vi.fn(),
  }
})
vi.mock('@/lib/reproducao', async (original) => {
  const real = await original<typeof import('@/lib/reproducao')>()
  return { ...real, listarInseminadores: vi.fn() }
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
  inseminada: false,
  comTouro: false,
  diagnostico: null,
})

beforeEach(() => {
  vi.mocked(reproducao.listarInseminadores).mockResolvedValue([{ id: 'i1', nome: 'João', ativo: true }])
  vi.mocked(lotes.lancarIatf).mockResolvedValue(undefined)
  vi.mocked(lotes.lancarDiagnostico).mockResolvedValue(undefined)
  vi.mocked(eventos.listarSemen).mockResolvedValue([
    {
      id: 's1',
      codigo: 'HOL-1',
      touro: 'Supremo',
      registro: null,
      racaId: null,
      racaNome: null,
      fornecedor: null,
      compra: null,
      compradas: 10,
      saldo: 10,
    },
  ])
  vi.mocked(lotes.marcarPassoFeito).mockResolvedValue(undefined)
  vi.mocked(lotes.obterLote).mockResolvedValue({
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

  it('lança a IATF: desmarca quem não foi inseminada e preenche o sêmen de todas', async () => {
    const user = userEvent.setup()
    renderizarApp(sessaoLogada(), '/reproducao/lotes/l1')
    await user.click(await screen.findByRole('button', { name: 'Lançar IATF' }))
    const janela = screen.getByRole('dialog', { name: 'Lançar IATF' })
    await within(janela).findByRole('option', { name: 'João' })
    await user.selectOptions(within(janela).getByLabelText('Inseminador'), 'João')
    await user.selectOptions(within(janela).getByLabelText('Preencher todas com o sêmen'), 's1')
    await user.click(within(janela).getByRole('checkbox', { name: /Estrela/ }))
    await user.click(within(janela).getByRole('button', { name: 'Lançar IATF (1 vaca)' }))
    expect(lotes.lancarIatf).toHaveBeenCalledWith('p11', {
      data: expect.any(String),
      inseminador: 'João',
      vacas: [
        { id: 'v1', inseminada: true, semenId: 's1' },
        { id: 'v2', inseminada: false, semenId: 's1' },
      ],
    })
  })

  it('lança o diagnóstico: prenha do touro só para quem ficou com o touro', async () => {
    const user = userEvent.setup()
    const base = await vi.mocked(lotes.obterLote).getMockImplementation()!('l1')
    vi.mocked(lotes.obterLote).mockResolvedValue({
      ...base!,
      passos: [
        { ...base!.passos[1], feitoEm: '2026-12-12' },
        {
          id: 'p41',
          dia: 41,
          nome: 'Tirar o touro e diagnóstico',
          tipo: 'diagnostico',
          data: '2027-01-11',
          feitoEm: null,
          feitoPor: null,
          produtos: [],
        },
      ],
      vacas: [
        { ...vaca('v1', 'AAAAAAA', 'Mimosa'), inseminada: true, comTouro: true },
        { ...vaca('v2', 'BBBBBBB', 'Estrela'), inseminada: true },
      ],
    })
    renderizarApp(sessaoLogada(), '/reproducao/lotes/l1')
    await user.click(await screen.findByRole('button', { name: 'Lançar diagnóstico' }))
    const janela = screen.getByRole('dialog', { name: 'Lançar diagnóstico' })
    expect(within(janela).getByRole('radio', { name: 'Prenha touro: Mimosa' })).toBeInTheDocument()
    expect(within(janela).queryByRole('radio', { name: 'Prenha touro: Estrela' })).not.toBeInTheDocument()
    expect(within(janela).getByRole('button', { name: 'Faltam 2 vacas' })).toBeDisabled()

    await user.click(within(janela).getByRole('radio', { name: 'Prenha touro: Mimosa' }))
    await user.click(within(janela).getByRole('radio', { name: 'Vazia: Estrela' }))
    await user.click(within(janela).getByRole('button', { name: 'Lançar diagnóstico e encerrar o lote' }))
    expect(lotes.lancarDiagnostico).toHaveBeenCalledWith('p41', expect.any(String), [
      { id: 'v1', resultado: 'touro' },
      { id: 'v2', resultado: 'vazia' },
    ])
  })
})
