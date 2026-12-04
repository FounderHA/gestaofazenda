import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { lerLoginLembrado } from '@/lib/lembrarLogin'
import { FAZENDA_A, FAZENDA_B, renderizarApp, sessaoLogada } from '@/test/sessao-falsa'

describe('app (logado)', () => {
  it('abre no Dashboard com as abas, a engrenagem e o nome da fazenda', () => {
    renderizarApp(sessaoLogada())
    expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeInTheDocument()
    expect(screen.getByText('Fazenda Boa Vista')).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Menu principal' })
    for (const aba of ['Início', 'Rebanho', 'Atividades', 'Leite', 'Estoque', 'Finanças']) {
      expect(menu).toHaveTextContent(aba)
    }
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/configuracoes')
  })

  it('esconde Finanças do Operador e bloqueia o acesso direto', () => {
    const operador = { ...FAZENDA_A, papel: 'operator' as const }
    renderizarApp(sessaoLogada({ fazendas: [operador], fazendaAtiva: operador }), '/financas')
    const menu = screen.getByRole('navigation', { name: 'Menu principal' })
    expect(menu).not.toHaveTextContent('Finanças')
    expect(screen.getByText('Você não tem permissão para ver esta tela.')).toBeInTheDocument()
  })

  it('fazenda sem tanque de leite: sem aba Leite, sem leite no Início e rota bloqueada', () => {
    const semTanque = { ...FAZENDA_A, tanque: false }
    const sessao = sessaoLogada({ fazendas: [semTanque], fazendaAtiva: semTanque })
    renderizarApp(sessao)
    const menu = screen.getByRole('navigation', { name: 'Menu principal' })
    expect(menu).not.toHaveTextContent('Leite')
    expect(screen.queryByText('Leite estimado hoje')).not.toBeInTheDocument()
    expect(screen.queryByText('Leite no tanque')).not.toBeInTheDocument()
    cleanup()
    renderizarApp(sessao, '/leite')
    expect(screen.getByText('Esta fazenda não tem tanque de leite.')).toBeInTheDocument()
  })

  it('troca o tema e a fonte em Configurações', async () => {
    renderizarApp(sessaoLogada(), '/configuracoes')
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Escuro'))
    expect(document.documentElement).toHaveClass('dark')

    await user.click(screen.getByLabelText('Grande'))
    expect(document.documentElement.dataset.fonte).toBe('grande')
  })

  it('sai da conta pelo botão Sair', async () => {
    const sessao = sessaoLogada()
    renderizarApp(sessao, '/configuracoes')
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sair' }))
    expect(sessao.sair).toHaveBeenCalled()
  })

  it('mostra "página não encontrada" para rotas desconhecidas', () => {
    renderizarApp(sessaoLogada(), '/nao-existe')
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument()
  })
})

describe('fazendas', () => {
  it('com várias fazendas e nenhuma escolhida, pede para escolher', async () => {
    const sessao = sessaoLogada({ fazendas: [FAZENDA_A, FAZENDA_B], fazendaAtiva: null })
    renderizarApp(sessao, '/rebanho')
    expect(await screen.findByRole('heading', { name: 'Escolha a fazenda' })).toBeInTheDocument()

    await userEvent.setup().click(screen.getByRole('button', { name: /Sítio Novo/ }))
    expect(sessao.escolherFazenda).toHaveBeenCalledWith('f2')
  })

  it('com várias fazendas, o nome no topo leva à troca', () => {
    renderizarApp(sessaoLogada({ fazendas: [FAZENDA_A, FAZENDA_B] }))
    expect(screen.getByRole('link', { name: /Trocar de fazenda/ })).toHaveAttribute('href', '/fazendas')
  })

  it('sem nenhuma fazenda, avisa que não há acesso', () => {
    renderizarApp(sessaoLogada({ fazendas: [], fazendaAtiva: null }))
    expect(screen.getByRole('heading', { name: 'Sem fazenda liberada' })).toBeInTheDocument()
  })
})

describe('login', () => {
  it('sem sessão, qualquer tela leva ao login', async () => {
    const router = renderizarApp({ estado: 'deslogado', entrar: vi.fn() }, '/estoque')
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/entrar')
  })

  it('mostra o erro quando a senha está errada', async () => {
    const entrar = vi.fn().mockResolvedValue({ ok: false, mensagem: 'E-mail ou senha incorretos.' })
    renderizarApp({ estado: 'deslogado', entrar }, '/entrar')
    const user = userEvent.setup()

    await user.type(screen.getByLabelText('E-mail'), 'ana@teste.local')
    await user.type(screen.getByLabelText('Senha'), 'errada123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(entrar).toHaveBeenCalledWith('ana@teste.local', 'errada123')
    expect(within(screen.getByRole('alert')).getByText('E-mail ou senha incorretos.')).toBeInTheDocument()
  })

  it('com "Lembrar" marcado, guarda e-mail e senha e preenche na próxima vez', async () => {
    const entrar = vi.fn().mockResolvedValue({ ok: true })
    renderizarApp({ estado: 'deslogado', entrar }, '/entrar')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('E-mail'), 'ana@teste.local')
    await user.type(screen.getByLabelText('Senha'), 'certa123')
    await user.click(screen.getByLabelText(/Lembrar e-mail e senha/))
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(lerLoginLembrado()).toEqual({ email: 'ana@teste.local', senha: 'certa123' })
    cleanup()

    renderizarApp({ estado: 'deslogado', entrar }, '/entrar')
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@teste.local')
    expect(screen.getByLabelText('Senha')).toHaveValue('certa123')
    expect(screen.getByLabelText(/Lembrar e-mail e senha/)).toBeChecked()

    await user.click(screen.getByLabelText(/Lembrar e-mail e senha/))
    expect(lerLoginLembrado()).toBeNull()
  })

  it('sem "Lembrar" marcado, não guarda nada', async () => {
    const entrar = vi.fn().mockResolvedValue({ ok: true })
    renderizarApp({ estado: 'deslogado', entrar }, '/entrar')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('E-mail'), 'ana@teste.local')
    await user.type(screen.getByLabelText('Senha'), 'certa123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(entrar).toHaveBeenCalled()
    expect(lerLoginLembrado()).toBeNull()
  })

  it('enquanto verifica a sessão, mostra o carregamento', () => {
    renderizarApp({ estado: 'carregando' })
    expect(screen.getByRole('status')).toHaveTextContent('Carregando')
  })
})
