import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as admin from '@/lib/admin'
import { PERFIL, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

vi.mock('@/lib/admin', async (original) => {
  const real = await original<typeof import('@/lib/admin')>()
  return {
    ...real,
    listarUsuarios: vi.fn(),
    listarFazendas: vi.fn(),
    criarConta: vi.fn(),
    vincular: vi.fn(),
    criarFazenda: vi.fn(),
    mudarTanque: vi.fn(),
    obterUso: vi.fn(),
  }
})

const master = () => sessaoLogada({ perfil: { ...PERFIL, isMaster: true } })

beforeEach(() => {
  vi.mocked(admin.listarFazendas).mockResolvedValue([
    { id: 'f1', nome: 'Fazenda Boa Vista', pessoas: 1, tanque: true },
  ])
  vi.mocked(admin.listarUsuarios).mockResolvedValue([
    {
      id: 'u2',
      nome: 'Bruno Lima',
      email: 'bruno@teste.local',
      isMaster: false,
      vinculos: [{ id: 'v1', fazendaId: 'f1', fazendaNome: 'Fazenda Boa Vista', papel: 'operator' }],
    },
  ])
})

describe('painel do Master', () => {
  it('aparece em Configurações só para o Master', () => {
    renderizarApp(master(), '/configuracoes')
    expect(screen.getByRole('link', { name: /Painel do Master/ })).toHaveAttribute('href', '/master')
  })

  it('não aparece para quem não é Master, e a rota fica bloqueada', () => {
    renderizarApp(sessaoLogada(), '/configuracoes')
    expect(screen.queryByRole('link', { name: /Painel do Master/ })).not.toBeInTheDocument()
  })

  it('bloqueia o acesso direto de quem não é Master', () => {
    renderizarApp(sessaoLogada(), '/master/usuarios')
    expect(screen.getByText('Você não tem permissão para ver esta tela.')).toBeInTheDocument()
    expect(admin.listarUsuarios).not.toHaveBeenCalled()
  })

  it('lista as pessoas com seus acessos', async () => {
    renderizarApp(master(), '/master')
    expect(await screen.findByText('Bruno Lima')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Papel em Fazenda Boa Vista' })).toHaveValue('operator')
  })

  it('cria uma conta já com acesso à fazenda e mostra os dados para repassar', async () => {
    vi.mocked(admin.criarConta).mockResolvedValue({ id: 'novo' })
    vi.mocked(admin.vincular).mockResolvedValue(undefined)
    const sessao = master()
    renderizarApp(sessao, '/master/usuarios')
    const user = userEvent.setup()

    await user.click(await screen.findByRole('button', { name: 'Nova conta' }))
    await user.type(screen.getByLabelText('Nome'), 'Carla Dias')
    await user.type(screen.getByLabelText('E-mail'), 'Carla@Teste.local')
    const senha = (screen.getByLabelText('Senha inicial') as HTMLInputElement).value
    await user.click(screen.getByRole('button', { name: 'Criar conta' }))

    expect(admin.criarConta).toHaveBeenCalledWith({ nome: 'Carla Dias', email: 'Carla@Teste.local', senha })
    expect(admin.vincular).toHaveBeenCalledWith('novo', 'f1', 'operator')
    expect(await screen.findByText('carla@teste.local')).toBeInTheDocument()
    expect(screen.getByText(senha)).toBeInTheDocument()
    expect(sessao.recarregar).toHaveBeenCalled()
  })

  it('mostra o erro devolvido pelo servidor', async () => {
    vi.mocked(admin.criarConta).mockRejectedValue(new Error('Já existe uma conta com este e-mail.'))
    renderizarApp(master(), '/master/usuarios')
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Nova conta' }))
    await user.type(screen.getByLabelText('Nome'), 'Bruno Lima')
    await user.type(screen.getByLabelText('E-mail'), 'bruno@teste.local')
    await user.click(screen.getByRole('button', { name: 'Criar conta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Já existe uma conta com este e-mail.')
  })

  it('fazenda com ou sem tanque de leite', async () => {
    vi.mocked(admin.criarFazenda).mockResolvedValue(undefined)
    vi.mocked(admin.mudarTanque).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderizarApp(master(), '/master/fazendas')
    const caixa = await screen.findByRole('checkbox', { name: 'Fazenda Boa Vista tem tanque de leite' })
    expect(caixa).toBeChecked()
    await user.click(caixa)
    expect(admin.mudarTanque).toHaveBeenCalledWith('f1', false)

    await user.type(screen.getByLabelText('Nova fazenda'), 'Sítio Seco')
    await user.click(screen.getByRole('checkbox', { name: 'Tem tanque de leite' }))
    await user.click(screen.getByRole('button', { name: 'Criar fazenda' }))
    expect(admin.criarFazenda).toHaveBeenCalledWith('Sítio Seco', false)
  })
})

describe('gerarSenha', () => {
  it('gera senhas com letras e números, sem caracteres confusos', () => {
    for (let i = 0; i < 200; i++) {
      const s = admin.gerarSenha()
      expect(s).toHaveLength(10)
      expect(s).toMatch(/[a-z]/)
      expect(s).toMatch(/\d/)
      expect(s).not.toMatch(/[01ilo]/)
    }
  })
})

describe('uso do sistema', () => {
  it('mostra os medidores com a % do plano grátis', async () => {
    vi.mocked(admin.obterUso).mockResolvedValue({
      bancoBytes: 50 * 1024 * 1024,
      fotosBytes: 800 * 1024 * 1024,
      fotosQtd: 120,
      contas: 3,
      ativos30d: 2,
      tabelas: [{ nome: 'animal_events', bytes: 2 * 1024 * 1024 }],
    })
    renderizarApp(master(), '/master/uso')
    expect(
      await screen.findByRole('meter', { name: 'Banco de dados: 10% do limite grátis' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Fotos: 78% do limite grátis' })).toBeInTheDocument()
    expect(screen.getByRole('meter', { name: 'Usuários ativos: < 1% do limite grátis' })).toBeInTheDocument()
    expect(screen.getByText('50 MB de 500 MB')).toBeInTheDocument()
    expect(screen.getByText('Histórico dos animais')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver no Supabase/ })).toHaveAttribute('target', '_blank')
  })
})
