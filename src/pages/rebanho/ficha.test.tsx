import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as eventos from '@/lib/eventos'
import * as lotes from '@/lib/lotes'
import * as rebanho from '@/lib/rebanho'
import { FAZENDA_A, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/rebanho', async (o) => ({
  ...(await o<typeof import('@/lib/rebanho')>()),
  listarAnimais: vi.fn(),
}))
vi.mock('@/lib/lotes', async (o) => ({
  ...(await o<typeof import('@/lib/lotes')>()),
  protocolosDoAnimal: vi.fn(),
}))
vi.mock('@/lib/eventos', async (o) => ({
  ...(await o<typeof import('@/lib/eventos')>()),
  listarEventos: vi.fn(),
}))

const base = {
  raca: null,
  proprietario: null,
  nascimento: null,
  leite: null,
  matriz: false,
  maeId: null,
  paiId: null,
  paiSemen: null,
  marcacao: null,
}
const vaca = (
  estado: rebanho.EstadoReprodutivo,
  situacao: rebanho.Situacao = 'na_fazenda',
): rebanho.Animal => ({
  ...base,
  id: 'v1',
  codigo: 'DFGDYFF',
  nome: 'Mimosa',
  sexo: 'femea',
  situacao,
  estado,
})

const insem: eventos.Evento = {
  id: 'e1',
  tipo: 'inseminacao',
  data: '2026-03-01',
  novaSituacao: null,
  comprador: null,
  peso: null,
  valor: null,
  causa: null,
  semen: { id: 's1', codigo: 'GIR-01', touro: 'Radar' },
  inseminador: 'João',
  previsaoParto: '2026-12-09',
  prenhe: null,
  medicamento: null,
  dose: null,
  bezerro: null,
  obs: null,
  autor: 'Ana Souza',
  criadoEm: '2026-03-01T10:00:00Z',
  loteId: null,
}

beforeEach(() => {
  vi.mocked(eventos.listarEventos).mockResolvedValue([insem])
  vi.mocked(lotes.protocolosDoAnimal).mockResolvedValue([])
})

describe('ficha do animal — ações por estado', () => {
  it('fêmea vazia: pode inseminar, não pode diagnosticar nem registrar parto', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('button', { name: /Inseminação/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Diagnóstico/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Registrar parto/ })).not.toBeInTheDocument()
  })

  it('fêmea inseminada: diagnóstico disponível e previsão de parto na ficha', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('inseminada')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('button', { name: /Diagnóstico/ })).toBeInTheDocument()
    expect(screen.getAllByText('09/12/2026').length).toBeGreaterThan(0)
    expect(screen.getByText(/por Ana Souza/)).toBeInTheDocument()
  })

  it('fêmea prenha: registrar parto leva ao cadastro com a mãe', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('prenha')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('link', { name: /Registrar parto/ })).toHaveAttribute(
      'href',
      '/rebanho/novo?mae=v1',
    )
    expect(screen.queryByRole('button', { name: /Inseminação/ })).not.toBeInTheDocument()
    // Perda da prenhez depois do diagnóstico: novo diagnóstico na ficha.
    expect(screen.getByRole('button', { name: /Diagnóstico/ })).toBeInTheDocument()
  })

  it('mostra os protocolos de IATF com o resultado e o que veio depois', async () => {
    const depois: eventos.Evento = {
      ...insem,
      id: 'd2',
      tipo: 'diagnostico',
      data: '2027-02-10',
      semen: null,
      previsaoParto: null,
      prenhe: false,
      loteId: 'l1',
    }
    vi.mocked(eventos.listarEventos).mockResolvedValue([depois, { ...insem, loteId: 'l1' }])
    vi.mocked(lotes.protocolosDoAnimal).mockResolvedValue([
      {
        loteId: 'l1',
        loteNome: 'IATF 01/12/2026',
        inicio: '2026-12-01',
        status: 'encerrado',
        iatfEm: '2026-12-12',
        semen: 'GIR-01 — Radar',
        comTouro: false,
        resultado: 'iatf',
        diagnosticoEm: '2027-01-11',
        saiuEm: null,
        motivo: null,
        eventosDoLote: ['e1'],
      },
    ])
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByText('IATF 01/12/2026')).toBeInTheDocument()
    expect(screen.getByText('Prenha da IATF')).toBeInTheDocument()
    expect(screen.getByText('D0 01/12/2026 · IATF 12/12/2026 · GIR-01 — Radar')).toBeInTheDocument()
    expect(screen.getByText('Depois: Diagnóstico vazia em 10/02/2027')).toBeInTheDocument()
  })

  it('topo da ficha: nº de marcação, depois o apelido; o código fica nos dados', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([{ ...vaca('vazia'), marcacao: '105' }])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Nº 105' })).toBeInTheDocument()
    expect(screen.getByText('Mimosa')).toBeInTheDocument()
    expect(screen.getByText('Código do animal')).toBeInTheDocument()
    expect(screen.getByText('DFGDYF-F')).toBeInTheDocument()
  })

  it('a família fica no mesmo quadro dos dados do animal', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    const titulo = await screen.findByRole('heading', { level: 1 })
    const quadro = titulo.closest('header')!
    const familia = within(quadro).getByRole('region', { name: 'Família' })
    expect(within(familia).getByText('Mãe desconhecida')).toBeInTheDocument()
    expect(within(familia).getByText('Pai desconhecido')).toBeInTheDocument()
  })

  it('animal vendido: não muda mais de situação', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia', 'vendida')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('button', { name: /Observação/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mudar situação/ })).not.toBeInTheDocument()
  })

  it('Operador vê o histórico mas não lança nada', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('inseminada')])
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/rebanho/v1')
    expect(await screen.findByText('Inseminação')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Diagnóstico/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Observação/ })).not.toBeInTheDocument()
  })
})

describe('ficha do animal — pesagem e medicação', () => {
  it('mostra a última pesagem e os botões de pesagem e medicação para animal ativo', async () => {
    const pesagem: eventos.Evento = {
      ...insem,
      id: 'p1',
      tipo: 'pesagem',
      data: '2026-11-20',
      peso: 432.5,
      semen: null,
      previsaoParto: null,
    }
    vi.mocked(eventos.listarEventos).mockResolvedValue([pesagem, insem])
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('inseminada')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByText('432,5 kg')).toBeInTheDocument()
    expect(screen.getByText('Pesagem: 432,5 kg')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Pesagem$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Medicação$/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Mostrar alterações/ })).toBeInTheDocument()
  })

  it('animal vendido não recebe pesagem nem medicação', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia', 'vendida')])
    renderizarApp(sessaoLogada(), '/rebanho/v1')
    expect(await screen.findByRole('button', { name: /Observação/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Pesagem$/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Medicação$/ })).not.toBeInTheDocument()
  })

  it('Operador não vê as alterações (o log é só para Admin e Master)', async () => {
    vi.mocked(rebanho.listarAnimais).mockResolvedValue([vaca('vazia')])
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/rebanho/v1')
    expect(await screen.findByText('Mimosa')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Mostrar alterações/ })).not.toBeInTheDocument()
  })
})
