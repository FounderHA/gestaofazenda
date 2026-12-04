import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { usePreferencias } from '@/app/PreferenciasProvider'
import {
  CHAVE_FAZENDA,
  SessaoContexto,
  type FazendaAcesso,
  type Perfil,
  type ResultadoEntrar,
  type Sessao,
} from '@/app/sessao'
import type { Fonte, Tema } from '@/lib/preferencias'
import { supabase } from '@/lib/supabase'

type Dados = { perfil: Perfil; fazendas: FazendaAcesso[] }

/** Lê perfil e fazendas acessíveis do usuário logado (o RLS filtra o resto). */
async function carregarDados(usuario: User): Promise<Dados> {
  const { data: p, error: erroPerfil } = await supabase
    .from('profiles')
    .select('id, full_name, is_master, theme, font_size')
    .eq('id', usuario.id)
    .single()
  if (erroPerfil) throw erroPerfil

  const perfil: Perfil = {
    id: p.id,
    email: usuario.email ?? '',
    nome: p.full_name || usuario.email || '',
    isMaster: p.is_master,
    tema: p.theme as Tema,
    fonte: p.font_size as Fonte,
  }

  let fazendas: FazendaAcesso[]
  if (perfil.isMaster) {
    const { data, error } = await supabase
      .from('farms')
      .select('id, name, has_milk_tank')
      .is('deleted_at', null)
      .order('name')
    if (error) throw error
    fazendas = data.map((f) => ({ id: f.id, nome: f.name, papel: 'master', tanque: f.has_milk_tank }))
  } else {
    const { data, error } = await supabase
      .from('farm_members')
      .select('role, farms(id, name, has_milk_tank)')
      .eq('user_id', usuario.id)
      .is('deleted_at', null)
    if (error) throw error
    fazendas = data
      .filter((m) => m.farms !== null)
      .map((m) => ({ id: m.farms!.id, nome: m.farms!.name, papel: m.role, tanque: m.farms!.has_milk_tank }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
  }
  return { perfil, fazendas }
}

/**
 * Envia uma chamada ao Supabase sem esperar a resposta. As consultas do
 * supabase-js só são enviadas quando alguém chama .then(), por isso não basta
 * "void consulta". Falhas aqui (log, preferências) não devem travar o app.
 */
function disparar(consulta: PromiseLike<unknown>) {
  consulta.then(
    () => undefined,
    () => undefined,
  )
}

function lerFazendaSalva(): string | null {
  try {
    return localStorage.getItem(CHAVE_FAZENDA)
  } catch {
    return null
  }
}

function salvarFazenda(id: string) {
  try {
    localStorage.setItem(CHAVE_FAZENDA, id)
  } catch {
    // Sem armazenamento (modo privado): só não lembra a escolha.
  }
}

function mensagemDeErro(erro: { message?: string; status?: number }): string {
  const msg = erro.message ?? ''
  if (/invalid login credentials/i.test(msg)) return 'E-mail ou senha incorretos.'
  if (/email not confirmed/i.test(msg)) return 'Esta conta ainda não foi liberada. Fale com o responsável.'
  if (/fetch|network/i.test(msg) || erro.status === 0) return 'Sem conexão com a internet. Tente de novo.'
  if (erro.status === 429) return 'Muitas tentativas. Aguarde um minuto e tente de novo.'
  return 'Não foi possível entrar agora. Tente de novo em instantes.'
}

export function SessaoProvider({ children }: { children: ReactNode }) {
  const { preferencias, atualizar } = usePreferencias()
  const [usuario, setUsuario] = useState<User | null | undefined>(undefined)
  const [dados, setDados] = useState<Dados | null>(null)
  const [fazendaId, setFazendaId] = useState<string | null>(lerFazendaSalva)
  // Muda para forçar nova leitura de perfil/fazendas (ex.: Master criou uma fazenda).
  const [versao, setVersao] = useState(0)
  // Evita gravar no perfil as preferências que acabaram de vir dele.
  const prefsDoPerfil = useRef<string | null>(null)

  // Acompanha a sessão do Supabase (inclui a sessão salva no aparelho).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setUsuario(data.session?.user ?? null))
    const { data } = supabase.auth.onAuthStateChange((_evento, sessao) => {
      setUsuario((atual) => (atual?.id === sessao?.user.id ? atual : (sessao?.user ?? null)))
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Carrega perfil e fazendas quando alguém entra.
  useEffect(() => {
    if (!usuario) return
    let cancelado = false
    carregarDados(usuario)
      .then((d) => {
        if (cancelado) return
        prefsDoPerfil.current = `${d.perfil.tema}|${d.perfil.fonte}`
        atualizar({ tema: d.perfil.tema, fonte: d.perfil.fonte })
        setDados(d)
      })
      .catch(async () => {
        // Perfil inacessível (conta removida/bloqueada): encerra a sessão.
        if (!cancelado) await supabase.auth.signOut()
      })
    return () => {
      cancelado = true
    }
  }, [usuario, atualizar, versao])

  // Preferências mudadas no aparelho passam a acompanhar a conta.
  useEffect(() => {
    if (!dados || dados.perfil.id !== usuario?.id) return
    const chave = `${preferencias.tema}|${preferencias.fonte}`
    if (chave === prefsDoPerfil.current) return
    prefsDoPerfil.current = chave
    disparar(
      supabase
        .from('profiles')
        .update({ theme: preferencias.tema, font_size: preferencias.fonte })
        .eq('id', dados.perfil.id),
    )
  }, [preferencias, dados, usuario])

  const entrar = useCallback(async (email: string, senha: string): Promise<ResultadoEntrar> => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha })
    if (error) {
      if (/invalid login credentials/i.test(error.message)) {
        disparar(supabase.rpc('log_failed_login', { p_email: email }))
      }
      return { ok: false, mensagem: mensagemDeErro(error) }
    }
    disparar(supabase.rpc('log_app_event', { p_event_type: 'login' }))
    return { ok: true }
  }, [])

  const sair = useCallback(async () => {
    await supabase.rpc('log_app_event', { p_event_type: 'logout' })
    await supabase.auth.signOut()
  }, [])

  const recarregar = useCallback(() => setVersao((v) => v + 1), [])

  const escolherFazenda = useCallback((id: string) => {
    salvarFazenda(id)
    setFazendaId(id)
  }, [])

  const sessao = useMemo<Sessao>(() => {
    if (usuario === undefined) return { estado: 'carregando' }
    if (!usuario) return { estado: 'deslogado', entrar }
    // Dados ainda não chegaram (ou são de outro usuário que saiu antes).
    if (!dados || dados.perfil.id !== usuario.id) return { estado: 'carregando' }

    const { fazendas } = dados
    // Com uma fazenda só, ela é escolhida automaticamente.
    const fazendaAtiva =
      fazendas.find((f) => f.id === fazendaId) ?? (fazendas.length === 1 ? fazendas[0] : null)
    return {
      estado: 'logado',
      perfil: dados.perfil,
      fazendas,
      fazendaAtiva,
      escolherFazenda,
      recarregar,
      sair,
    }
  }, [usuario, dados, fazendaId, entrar, escolherFazenda, recarregar, sair])

  return <SessaoContexto.Provider value={sessao}>{children}</SessaoContexto.Provider>
}
