import {
  PawPrint,
  ClipboardList,
  LayoutDashboard,
  Milk,
  Package,
  Settings,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export type Papel = 'master' | 'admin' | 'operator'

export interface ItemNavegacao {
  caminho: string
  rotulo: string
  /** Rótulo curto para a barra inferior do celular. */
  rotuloCurto: string
  icone: LucideIcon
  /** Papéis que veem o item. Ausente = todos. (Aplicado a partir da Etapa 5.) */
  papeis?: Papel[]
  /** Aparece na barra inferior do celular (os demais ficam em "Mais"). */
  barraInferior: boolean
}

export const NAVEGACAO: ItemNavegacao[] = [
  { caminho: '/', rotulo: 'Dashboard', rotuloCurto: 'Início', icone: LayoutDashboard, barraInferior: true },
  { caminho: '/rebanho', rotulo: 'Rebanho', rotuloCurto: 'Rebanho', icone: PawPrint, barraInferior: true },
  {
    caminho: '/atividades',
    rotulo: 'Atividades',
    rotuloCurto: 'Atividades',
    icone: ClipboardList,
    barraInferior: true,
  },
  { caminho: '/leite', rotulo: 'Leite', rotuloCurto: 'Leite', icone: Milk, barraInferior: true },
  { caminho: '/estoque', rotulo: 'Estoque', rotuloCurto: 'Estoque', icone: Package, barraInferior: true },
  {
    caminho: '/financas',
    rotulo: 'Finanças',
    rotuloCurto: 'Finanças',
    icone: Wallet,
    papeis: ['master', 'admin'],
    barraInferior: false,
  },
  {
    caminho: '/configuracoes',
    rotulo: 'Configurações',
    rotuloCurto: 'Config.',
    icone: Settings,
    barraInferior: false,
  },
]
