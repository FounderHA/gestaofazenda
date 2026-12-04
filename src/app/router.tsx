import { createBrowserRouter, Navigate } from 'react-router'
import { ExigeMaster, ExigePapel, ExigeTanque, Protegida } from '@/app/Protegida'
import { AppLayout } from '@/components/layout/AppLayout'
import { Atividades } from '@/pages/atividades/Atividades'
import { DetalheAtividade } from '@/pages/atividades/DetalheAtividade'
import { FormAtividade } from '@/pages/atividades/FormAtividade'
import { Configuracoes } from '@/pages/Configuracoes'
import { Dashboard } from '@/pages/Dashboard'
import { Entrar } from '@/pages/Entrar'
import { Financas } from '@/pages/financas/Financas'
import { FormDespesa } from '@/pages/financas/FormDespesa'
import { Historico } from '@/pages/Historico'
import { Leite } from '@/pages/leite/Leite'
import { DetalheItem } from '@/pages/estoque/DetalheItem'
import { Estoque } from '@/pages/estoque/Estoque'
import { FormItem } from '@/pages/estoque/FormItem'
import { EscolherFazenda } from '@/pages/EscolherFazenda'
import { FazendasMaster } from '@/pages/master/FazendasMaster'
import { FornecedoresMaster } from '@/pages/master/FornecedoresMaster'
import { InseminadoresMaster } from '@/pages/master/InseminadoresMaster'
import { PainelMaster } from '@/pages/master/PainelMaster'
import { ProprietariosMaster } from '@/pages/master/ProprietariosMaster'
import { SemenMaster } from '@/pages/master/SemenMaster'
import { UsuariosMaster } from '@/pages/master/UsuariosMaster'
import { NaoEncontrada } from '@/pages/NaoEncontrada'
import { FichaAnimal } from '@/pages/rebanho/FichaAnimal'
import { FormAnimal } from '@/pages/rebanho/FormAnimal'
import { Rebanho } from '@/pages/rebanho/Rebanho'
import { DetalheLote } from '@/pages/reproducao/DetalheLote'
import { FormLote } from '@/pages/reproducao/FormLote'
import { FormProtocolo } from '@/pages/reproducao/FormProtocolo'
import { Reproducao } from '@/pages/reproducao/Reproducao'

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
      { path: 'reproducao', element: <Reproducao /> },
      {
        path: 'reproducao/lotes/novo',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormLote />
          </ExigePapel>
        ),
      },
      { path: 'reproducao/lotes/:id', element: <DetalheLote /> },
      {
        path: 'reproducao/modelos/novo',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormProtocolo />
          </ExigePapel>
        ),
      },
      {
        path: 'reproducao/modelos/:id',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormProtocolo />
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
      {
        path: 'leite',
        element: (
          <ExigeTanque>
            <Leite />
          </ExigeTanque>
        ),
      },
      { path: 'estoque', element: <Estoque /> },
      {
        path: 'estoque/novo',
        element: (
          <ExigePapel papeis={['master']}>
            <FormItem />
          </ExigePapel>
        ),
      },
      { path: 'estoque/:id', element: <DetalheItem /> },
      {
        path: 'estoque/:id/editar',
        element: (
          <ExigePapel papeis={['master']}>
            <FormItem />
          </ExigePapel>
        ),
      },
      {
        path: 'financas',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <Financas />
          </ExigePapel>
        ),
      },
      {
        path: 'financas/nova',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormDespesa />
          </ExigePapel>
        ),
      },
      {
        path: 'financas/:id',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <FormDespesa />
          </ExigePapel>
        ),
      },
      {
        path: 'historico',
        element: (
          <ExigePapel papeis={['master', 'admin']}>
            <Historico />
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
          { path: 'inseminadores', element: <InseminadoresMaster /> },
          { path: 'fornecedores', element: <FornecedoresMaster /> },
        ],
      },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]

export const router = createBrowserRouter(rotas)
