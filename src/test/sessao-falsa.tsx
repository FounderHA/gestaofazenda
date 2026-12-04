import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import { PreferenciasProvider } from '@/app/PreferenciasProvider'
import { rotas } from '@/app/router'
import { SessaoContexto, type FazendaAcesso, type Perfil, type Sessao } from '@/app/sessao'

export const PERFIL: Perfil = {
  id: 'u1',
  email: 'ana@teste.local',
  nome: 'Ana Souza',
  isMaster: false,
  tema: 'sistema',
  fonte: 'normal',
}

export const FAZENDA_A: FazendaAcesso = { id: 'f1', nome: 'Fazenda Boa Vista', papel: 'admin', tanque: true }
export const FAZENDA_B: FazendaAcesso = { id: 'f2', nome: 'Sítio Novo', papel: 'operator', tanque: true }

/** Monta uma sessão logada com valores padrão, sobrescrevendo o necessário. */
export function sessaoLogada(
  mudancas: Partial<Extract<Sessao, { estado: 'logado' }>> = {},
): Extract<Sessao, { estado: 'logado' }> {
  return {
    estado: 'logado',
    perfil: PERFIL,
    fazendas: [FAZENDA_A],
    fazendaAtiva: FAZENDA_A,
    escolherFazenda: vi.fn(),
    recarregar: vi.fn(),
    sair: vi.fn().mockResolvedValue(undefined),
    ...mudancas,
  }
}

/** Renderiza o app inteiro (rotas reais) com a sessão informada. */
export function renderizarApp(sessao: Sessao, caminho = '/') {
  const router = createMemoryRouter(rotas, { initialEntries: [caminho] })
  render(
    <PreferenciasProvider>
      <SessaoContexto.Provider value={sessao}>
        <RouterProvider router={router} />
      </SessaoContexto.Provider>
    </PreferenciasProvider>,
  )
  return router
}
