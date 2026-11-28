import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as eventos from '@/lib/eventos'
import * as rebanho from '@/lib/rebanho'
import { FAZENDA_A, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/rebanho', async (o) => ({
  ...(await o<typeof import('@/lib/rebanho')>()),
  listarAnimais: vi.fn(),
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
  bezerro: null,
  obs: null,
  autor: 'Ana Souza',
  criadoEm: '2026-03-01T10:00:00Z',
}

beforeEach(() => vi.mocked(eventos.listarEventos).mockResolvedValue([insem]))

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
