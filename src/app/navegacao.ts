import {
  ClipboardList,
  HeartPulse,
  LayoutDashboard,
  Milk,
  Package,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { CabecaBoi } from '@/components/icones/CabecaBoi'

export type Papel = 'master' | 'admin' | 'operator'

export interface ItemNavegacao {
  caminho: string
  rotulo: string
  icone: LucideIcon
  /** Papéis que veem o item. Ausente = todos. (Aplicado a partir da Etapa 5.) */
  papeis?: Papel[]
  /** Só aparece em fazenda com tanque de leite. */
  precisaTanque?: boolean
}

/** Abas do topo (celular e PC). Configurações fica na engrenagem do cabeçalho. */
export const NAVEGACAO: ItemNavegacao[] = [
  { caminho: '/', rotulo: 'Início', icone: LayoutDashboard },
  { caminho: '/rebanho', rotulo: 'Rebanho', icone: CabecaBoi },
  { caminho: '/reproducao', rotulo: 'Reprodução', icone: HeartPulse },
  { caminho: '/atividades', rotulo: 'Atividades', icone: ClipboardList },
  { caminho: '/leite', rotulo: 'Leite', icone: Milk, precisaTanque: true },
  { caminho: '/estoque', rotulo: 'Estoque', icone: Package },
  { caminho: '/financas', rotulo: 'Finanças', icone: Wallet, papeis: ['master', 'admin'] },
]
