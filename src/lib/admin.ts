import { FunctionsHttpError } from '@supabase/supabase-js'
import type { Papel } from '@/app/navegacao'
import { supabase } from '@/lib/supabase'

/*
 * Operações do painel do Master. Fazendas e vínculos são gravados direto nas
 * tabelas (o RLS só permite ao Master). Criar conta e redefinir senha passam
 * pela Edge Function "admin-usuarios", que guarda a chave secreta.
 */

export type PapelFazenda = Exclude<Papel, 'master'>

export interface FazendaAdmin {
  id: string
  nome: string
  pessoas: number
  /** Tem tanque de leite. */
  tanque: boolean
}

export interface Vinculo {
  id: string
  fazendaId: string
  fazendaNome: string
  papel: PapelFazenda
}

export interface UsuarioAdmin {
  id: string
  nome: string
  email: string
  isMaster: boolean
  vinculos: Vinculo[]
}

export async function listarFazendas(): Promise<FazendaAdmin[]> {
  const { data, error } = await supabase
    .from('farms')
    .select('id, name, has_milk_tank, farm_members(id, deleted_at)')
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return data.map((f) => ({
    id: f.id,
    nome: f.name,
    pessoas: f.farm_members.filter((m) => m.deleted_at === null).length,
    tanque: f.has_milk_tank,
  }))
}

export async function criarFazenda(nome: string, tanque = true) {
  const { error } = await supabase.from('farms').insert({ name: nome.trim(), has_milk_tank: tanque })
  if (error) throw error
}

export async function renomearFazenda(id: string, nome: string) {
  const { error } = await supabase.from('farms').update({ name: nome.trim() }).eq('id', id)
  if (error) throw error
}

export async function mudarTanque(id: string, tanque: boolean) {
  const { error } = await supabase.from('farms').update({ has_milk_tank: tanque }).eq('id', id)
  if (error) throw error
}

export async function listarUsuarios(): Promise<UsuarioAdmin[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, full_name, email, is_master, farm_members!farm_members_user_id_fkey(id, role, deleted_at, farms(id, name))',
    )
    .order('full_name')
  if (error) throw error
  return data.map((p) => ({
    id: p.id,
    nome: p.full_name || p.email,
    email: p.email,
    isMaster: p.is_master,
    vinculos: p.farm_members
      .filter((m) => m.deleted_at === null && m.farms !== null)
      .map((m) => ({ id: m.id, fazendaId: m.farms!.id, fazendaNome: m.farms!.name, papel: m.role }))
      .sort((a, b) => a.fazendaNome.localeCompare(b.fazendaNome, 'pt-BR')),
  }))
}

export async function vincular(usuarioId: string, fazendaId: string, papel: PapelFazenda) {
  const { error } = await supabase
    .from('farm_members')
    .insert({ user_id: usuarioId, farm_id: fazendaId, role: papel })
  if (error) {
    if (error.code === '23505') throw new Error('Esta pessoa já tem acesso a esta fazenda.')
    throw error
  }
}

export async function mudarPapel(vinculoId: string, papel: PapelFazenda) {
  const { error } = await supabase.from('farm_members').update({ role: papel }).eq('id', vinculoId)
  if (error) throw error
}

/** Remove o acesso (exclusão lógica: o histórico continua). */
export async function removerVinculo(vinculoId: string) {
  const { error } = await supabase
    .from('farm_members')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', vinculoId)
  if (error) throw error
}

async function chamarFuncao<T>(corpo: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>('admin-usuarios', { body: corpo })
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detalhe = (await error.context.json().catch(() => null)) as { erro?: string } | null
      throw new Error(detalhe?.erro ?? 'Não foi possível concluir. Tente de novo.')
    }
    throw new Error('Sem conexão com o servidor. Tente de novo.')
  }
  return data as T
}

export function criarConta(dados: { email: string; nome: string; senha: string }) {
  return chamarFuncao<{ id: string }>({ acao: 'criar', ...dados })
}

export function redefinirSenha(usuarioId: string, senha: string) {
  return chamarFuncao<{ ok: true }>({ acao: 'redefinir_senha', usuario_id: usuarioId, senha })
}

/** Senha inicial fácil de ditar: sem letras/números parecidos (0/O, 1/l). */
export function gerarSenha(tamanho = 10): string {
  const letras = 'abcdefghjkmnpqrstuvwxyz'
  const numeros = '23456789'
  const todos = letras + numeros
  const aleatorio = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n
  const chars = Array.from({ length: tamanho }, () => todos[aleatorio(todos.length)])
  // Garante ao menos uma letra e um número, em posições diferentes.
  const i = aleatorio(tamanho)
  let j = aleatorio(tamanho - 1)
  if (j >= i) j++
  chars[i] = letras[aleatorio(letras.length)]
  chars[j] = numeros[aleatorio(numeros.length)]
  return chars.join('')
}

export function mensagem(erro: unknown): string {
  if (erro instanceof Error && erro.message) return erro.message
  return 'Algo deu errado. Tente de novo.'
}

export const NOME_PAPEL: Record<Papel, string> = {
  master: 'Master',
  admin: 'Administrador',
  operator: 'Operador',
}

// ---------------------------------------------------------------- Proprietários
export async function criarProprietario(nome: string) {
  const { error } = await supabase.from('owners').insert({ name: nome.trim(), sort_order: 100 })
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um proprietário com este nome.')
    throw error
  }
}

export async function atualizarProprietario(id: string, mudanca: { nome?: string; ativo?: boolean }) {
  const { error } = await supabase
    .from('owners')
    .update({
      ...(mudanca.nome !== undefined && { name: mudanca.nome.trim() }),
      ...(mudanca.ativo !== undefined && { active: mudanca.ativo }),
    })
    .eq('id', id)
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um proprietário com este nome.')
    throw error
  }
}

/** Limites do plano grátis do Supabase (para os medidores do Master). */
export const LIMITES_GRATIS = {
  bancoBytes: 500 * 1024 * 1024,
  fotosBytes: 1024 * 1024 * 1024,
  contasAtivas: 50_000,
  transferenciaGB: 5,
} as const

export interface UsoSistema {
  bancoBytes: number
  fotosBytes: number
  fotosQtd: number
  contas: number
  ativos30d: number
  tabelas: { nome: string; bytes: number }[]
}

/** Uso do sistema (só o Master): banco, fotos, contas e maiores tabelas. */
export async function obterUso(): Promise<UsoSistema> {
  const { data, error } = await supabase.rpc('system_usage')
  if (error) throw error
  const d = data as {
    banco_bytes: number
    fotos_bytes: number
    fotos_qtd: number
    contas: number
    ativos_30d: number
    tabelas: { nome: string; bytes: number }[]
  }
  return {
    bancoBytes: Number(d.banco_bytes),
    fotosBytes: Number(d.fotos_bytes),
    fotosQtd: Number(d.fotos_qtd),
    contas: Number(d.contas),
    ativos30d: Number(d.ativos_30d),
    tabelas: d.tabelas.map((t) => ({ nome: t.nome, bytes: Number(t.bytes) })),
  }
}

/** Painel de uso do projeto no Supabase (transferência de dados etc.). */
export function linkUsoSupabase(): string {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const ref = url?.match(/^https:\/\/([a-z0-9]+)\.supabase\.co/)?.[1]
  return ref ? `https://supabase.com/dashboard/project/${ref}/usage` : 'https://supabase.com/dashboard'
}

/** Tamanho legível: 12,3 MB. */
export function tamanhoBR(bytes: number): string {
  const un = ['B', 'KB', 'MB', 'GB']
  let v = bytes
  let i = 0
  while (v >= 1024 && i < un.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toLocaleString('pt-BR', { maximumFractionDigits: i === 0 ? 0 : 1 })} ${un[i]}`
}
