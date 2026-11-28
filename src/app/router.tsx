import { createBrowserRouter } from 'react-router'
import { AppLayout } from '@/components/layout/AppLayout'
import { PaginaEmConstrucao } from '@/components/layout/PaginaEmConstrucao'
import { Configuracoes } from '@/pages/Configuracoes'
import { Dashboard } from '@/pages/Dashboard'
import { Mais } from '@/pages/Mais'
import { NaoEncontrada } from '@/pages/NaoEncontrada'

export const rotas = [
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'rebanho', element: <PaginaEmConstrucao titulo="Rebanho" etapa="Etapa 7" /> },
      { path: 'atividades', element: <PaginaEmConstrucao titulo="Atividades" etapa="Etapa 8" /> },
      { path: 'leite', element: <PaginaEmConstrucao titulo="Leite" etapa="Etapa 10" /> },
      { path: 'estoque', element: <PaginaEmConstrucao titulo="Estoque" etapa="Etapa 9" /> },
      { path: 'financas', element: <PaginaEmConstrucao titulo="Finanças" etapa="Etapa 12" /> },
      { path: 'configuracoes', element: <Configuracoes /> },
      { path: 'mais', element: <Mais /> },
      { path: '*', element: <NaoEncontrada /> },
    ],
  },
]

export const router = createBrowserRouter(rotas)
