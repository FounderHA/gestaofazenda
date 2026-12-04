import type { ReactNode } from 'react'
import { Milk, ShieldOff } from 'lucide-react'
import { Navigate, useLocation } from 'react-router'
import type { Papel } from '@/app/navegacao'
import { papelAtual, useSessao } from '@/app/sessao'
import { Carregando } from '@/components/layout/Carregando'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { SemAcesso } from '@/pages/SemAcesso'

/**
 * Guarda das telas internas: exige login e (por padrão) uma fazenda escolhida.
 * A segurança de verdade está no banco (RLS); aqui é só a navegação.
 */
export function Protegida({
  children,
  exigeFazenda = true,
}: {
  children: ReactNode
  exigeFazenda?: boolean
}) {
  const sessao = useSessao()
  const local = useLocation()

  if (sessao.estado === 'carregando') return <Carregando />
  if (sessao.estado === 'deslogado') return <Navigate to="/entrar" replace state={{ de: local.pathname }} />
  if (sessao.fazendas.length === 0) return <SemAcesso />
  if (exigeFazenda && !sessao.fazendaAtiva) return <Navigate to="/fazendas" replace />
  return children
}

/** Mostra o conteúdo só para os papéis indicados (na fazenda ativa). */
export function ExigePapel({ papeis, children }: { papeis: Papel[]; children: ReactNode }) {
  const papel = papelAtual(useSessao())
  if (!papel || !papeis.includes(papel)) {
    return <EstadoVazio icone={ShieldOff} texto="Você não tem permissão para ver esta tela." />
  }
  return children
}

/** Telas do leite: só em fazenda com tanque de leite. */
export function ExigeTanque({ children }: { children: ReactNode }) {
  const sessao = useSessao()
  if (sessao.estado === 'logado' && sessao.fazendaAtiva && !sessao.fazendaAtiva.tanque) {
    return <EstadoVazio icone={Milk} texto="Esta fazenda não tem tanque de leite." />
  }
  return children
}

/** Área exclusiva do Master. */
export function ExigeMaster({ children }: { children: ReactNode }) {
  const sessao = useSessao()
  if (sessao.estado !== 'logado' || !sessao.perfil.isMaster) {
    return <EstadoVazio icone={ShieldOff} texto="Você não tem permissão para ver esta tela." />
  }
  return children
}
