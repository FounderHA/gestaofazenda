import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { describe, expect, it } from 'vitest'
import { PreferenciasProvider } from './PreferenciasProvider'
import { rotas } from './router'

function renderizar(caminho = '/') {
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  render(
    <PreferenciasProvider>
      <RouterProvider router={router} />
    </PreferenciasProvider>,
  )
}

describe('app', () => {
  it('abre no Dashboard com as abas e a engrenagem', () => {
    renderizar()
    expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeInTheDocument()
    const menu = screen.getByRole('navigation', { name: 'Menu principal' })
    for (const aba of ['Início', 'Rebanho', 'Atividades', 'Leite', 'Estoque', 'Finanças']) {
      expect(menu).toHaveTextContent(aba)
    }
    expect(screen.getByRole('link', { name: 'Configurações' })).toHaveAttribute('href', '/configuracoes')
  })

  it('troca o tema e a fonte em Configurações', async () => {
    renderizar('/configuracoes')
    const user = userEvent.setup()

    await user.click(screen.getByLabelText('Escuro'))
    expect(document.documentElement).toHaveClass('dark')

    await user.click(screen.getByLabelText('Grande'))
    expect(document.documentElement.dataset.fonte).toBe('grande')
  })

  it('mostra "página não encontrada" para rotas desconhecidas', () => {
    renderizar('/nao-existe')
    expect(screen.getByRole('heading', { name: 'Página não encontrada' })).toBeInTheDocument()
  })
})
