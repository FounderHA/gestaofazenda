import { createBrowserRouter, Navigate } from 'react-router'
import { ExigeMaster, ExigePapel, Protegida } from '@/app/Protegida'
import { AppLayout } from '@/components/layout/AppLayout'
import { PaginaEmConstrucao } from '@/components/layout/PaginaEmConstrucao'
import { Configuracoes } from '@/pages/Configuracoes'
import { Dashboard } from '@/pages/Dashboard'
import { Entrar } from '@/pages/Entrar'
import { EscolherFazenda } from '@/pages/EscolherFazenda'
import { FazendasMaster } from '@/pages/master/FazendasMaster'
import { PainelMaster } from '@/pages/master/PainelMaster'
import { UsuariosMaster } from '@/pages/master/UsuariosMaster'
import { NaoEncontrada } from '@/pages/NaoEncontrada'

export const rotas = [
  { path: '/entrar', element: <Entrar /> },
  {
    path: '/fazendas',
    element: (
      <Protegida exigeFazenda={false}>
        <EscolherFazenda />
      </Protegida>
    ),
  },
  {
    path: '/',
    element: (
      <Protegida>
        <AppLayout />
      </Protegida>
    ),
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'rebanho', element: <PaginaEmConstrucao titulo="Rebanho" etapa="Etapa 7" /> },
      { path: 'atividades', element: <PaginaEmConstrucao titulo="Atividades" etapa="Etapa 8" /> },
      { path: 'leite', element: <PaginaEmConstrucao titulo="Leite" etapa="Etapa 10" /> },
      { path: 'estoque', element: <PaginaEmConstrucao titulo="Estoque" etapa="Etapa 9" /> },
      {
        path: 'financas',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <PaginaEmConstrucao titulo="Finanças" etapa="Etapa 12" />
          </ExigePapel>
        ),
      },
      { path: 'configuracoes', element: <Configuracoes /> },
      {
        path: 'master',
        element: (
          <ExigeMaster>
            <PainelMaster />
          </ExigeMaster>
        ),
        children: [
          { index: true, element: <Navigate to="usuarios" replace /> },
          { path: 'usuarios', element: <UsuariosMaster /> },
          { path: 'fazendas', element: <FazendasMaster /> },
        ],
      },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]

export const router = createBrowserRouter(rotas)
