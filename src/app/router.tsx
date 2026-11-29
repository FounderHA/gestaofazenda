import { createBrowserRouter, Navigate } from 'react-router'
import { ExigeMaster, ExigePapel, Protegida } from '@/app/Protegida'
import { AppLayout } from '@/components/layout/AppLayout'
import { PaginaEmConstrucao } from '@/components/layout/PaginaEmConstrucao'
import { Atividades } from '@/pages/atividades/Atividades'
import { DetalheAtividade } from '@/pages/atividades/DetalheAtividade'
import { FormAtividade } from '@/pages/atividades/FormAtividade'
import { Configuracoes } from '@/pages/Configuracoes'
import { Dashboard } from '@/pages/Dashboard'
import { Entrar } from '@/pages/Entrar'
import { EscolherFazenda } from '@/pages/EscolherFazenda'
import { FazendasMaster } from '@/pages/master/FazendasMaster'
import { PainelMaster } from '@/pages/master/PainelMaster'
import { ProprietariosMaster } from '@/pages/master/ProprietariosMaster'
import { SemenMaster } from '@/pages/master/SemenMaster'
import { UsuariosMaster } from '@/pages/master/UsuariosMaster'
import { NaoEncontrada } from '@/pages/NaoEncontrada'
import { FichaAnimal } from '@/pages/rebanho/FichaAnimal'
import { FormAnimal } from '@/pages/rebanho/FormAnimal'
import { Rebanho } from '@/pages/rebanho/Rebanho'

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
      { path: 'rebanho', element: <Rebanho /> },
      {
        path: 'rebanho/novo',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormAnimal />
          </ExigePapel>
        ),
      },
      { path: 'rebanho/:id', element: <FichaAnimal /> },
      {
        path: 'rebanho/:id/editar',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormAnimal />
          </ExigePapel>
        ),
      },
      { path: 'atividades', element: <Atividades /> },
      { path: 'atividades/nova', element: <FormAtividade /> },
      { path: 'atividades/:id', element: <DetalheAtividade /> },
      {
        path: 'atividades/:id/editar',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormAtividade />
          </ExigePapel>
        ),
      },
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
          { path: 'proprietarios', element: <ProprietariosMaster /> },
          { path: 'semen', element: <SemenMaster /> },
        ],
      },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]

export const router = createBrowserRouter(rotas)
