import { createContext, useContext } from 'react'
import type { Papel } from '@/app/navegacao'
import type { Fonte, Tema } from '@/lib/preferencias'

/*
 * Contrato da sessão. Fica separado do provedor (que fala com o Supabase) para
 * que telas e testes dependam só deste formato.
 */

export interface Perfil {
  id: string
  email: string
  nome: string
  isMaster: boolean
  tema: Tema
  fonte: Fonte
}

export interface FazendaAcesso {
  id: string
  nome: string
  /** Papel do usuário nesta fazenda. Para o Master é sempre "master". */
  papel: Papel
  /** A fazenda tem tanque de leite. Sem tanque, o app esconde o montante armazenado. */
  tanque: boolean
}

export type ResultadoEntrar = { ok: true } | { ok: false; mensagem: string }

export type Sessao =
  | { estado: 'carregando' }
  | { estado: 'deslogado'; entrar: (email: string, senha: string) => Promise<ResultadoEntrar> }
  | {
      estado: 'logado'
      perfil: Perfil
      fazendas: FazendaAcesso[]
      /** Fazenda escolhida (null = ainda precisa escolher). */
      fazendaAtiva: FazendaAcesso | null
      escolherFazenda: (id: string) => void
      /** Relê perfil e fazendas (depois de mudanças feitas pelo Master). */
      recarregar: () => void
      sair: () => Promise<void>
    }

export const SessaoContexto = createContext<Sessao | null>(null)

export function useSessao(): Sessao {
  const sessao = useContext(SessaoContexto)
  if (!sessao) throw new Error('useSessao precisa estar dentro de <SessaoProvider>')
  return sessao
}

/** Atalho para telas que só existem com alguém logado. */
export function useSessaoLogada() {
  const sessao = useSessao()
  if (sessao.estado !== 'logado') throw new Error('Esta tela exige login.')
  return sessao
}

/** Papel na fazenda ativa (ou null). */
export function papelAtual(sessao: Sessao): Papel | null {
  return sessao.estado === 'logado' ? (sessao.fazendaAtiva?.papel ?? null) : null
}

export const CHAVE_FAZENDA = 'gf:fazenda'
