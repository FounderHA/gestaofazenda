import { assinar, enviarArquivos } from '@/lib/fotos'
import { supabase } from '@/lib/supabase'

const PASTA_FOTOS = 'fotos-atividades'
/** Máximo de fotos por execução. */
export const MAX_FOTOS = 6

/* Atividades (Etapa 8). O status muda só por registros (task_updates). */

export type Prioridade = 'baixa' | 'media' | 'alta' | 'urgente'
export type StatusAtividade = 'pendente' | 'em_andamento' | 'aguardando' | 'concluida' | 'cancelada'
export type TipoRegistro = 'execucao' | 'pausa' | 'conclusao' | 'confirmacao' | 'recusa' | 'cancelamento'

export const NOME_PRIORIDADE: Record<Prioridade, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
  urgente: 'Urgente',
}
export const NOME_STATUS: Record<StatusAtividade, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  aguardando: 'Aguardando confirmação',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
}
export const TOM_PRIORIDADE = {
  baixa: 'neutro',
  media: 'neutro',
  alta: 'atencao',
  urgente: 'alerta',
} as const
export const TOM_STATUS = {
  pendente: 'neutro',
  em_andamento: 'atencao',
  aguardando: 'destaque',
  concluida: 'sucesso',
  cancelada: 'neutro',
} as const

export const ABERTAS: StatusAtividade[] = ['pendente', 'em_andamento', 'aguardando']

export interface Pessoa {
  id: string
  nome: string
}

export interface Atividade {
  id: string
  titulo: string
  descricao: string | null
  prioridade: Prioridade
  prazo: string | null
  status: StatusAtividade
  motivoCancelamento: string | null
  responsavel: Pessoa | null
  animal: { id: string; codigo: string; nome: string | null; marcacao: string | null } | null
  criadaPor: string | null
  criadaEm: string
}

export interface FotoRegistro {
  id: string
  url: string
  miniatura: string
}

export interface Registro {
  id: string
  tipo: TipoRegistro
  obs: string | null
  autor: string | null
  em: string
  fotos: FotoRegistro[]
}

const CAMPOS =
  'id, title, description, priority, due_date, status, cancel_reason, created_by, created_at, responsavel:profiles!tasks_assignee_id_fkey(id, full_name, email), animals(id, code, name, marking_number)'

type Linha = {
  id: string
  title: string
  description: string | null
  priority: string
  due_date: string | null
  status: string
  cancel_reason: string | null
  created_by: string | null
  created_at: string
  responsavel: { id: string; full_name: string; email: string } | null
  animals: { id: string; code: string; name: string | null; marking_number: string | null } | null
}

/** Nomes de quem criou/registrou (perfis visíveis: colegas da fazenda e o Master). */
async function nomes(ids: (string | null)[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((v): v is string => Boolean(v)))]
  const mapa = new Map<string, string>()
  if (unicos.length === 0) return mapa
  const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', unicos)
  data?.forEach((p) => mapa.set(p.id, p.full_name || p.email))
  return mapa
}

function paraAtividade(l: Linha, autores: Map<string, string>): Atividade {
  return {
    id: l.id,
    titulo: l.title,
    descricao: l.description,
    prioridade: l.priority as Prioridade,
    prazo: l.due_date,
    status: l.status as StatusAtividade,
    motivoCancelamento: l.cancel_reason,
    responsavel: l.responsavel
      ? { id: l.responsavel.id, nome: l.responsavel.full_name || l.responsavel.email }
      : null,
    animal: l.animals
      ? { id: l.animals.id, codigo: l.animals.code, nome: l.animals.name, marcacao: l.animals.marking_number }
      : null,
    criadaPor: l.created_by ? (autores.get(l.created_by) ?? null) : null,
    criadaEm: l.created_at,
  }
}

/** Atividades visíveis da fazenda (o RLS já esconde as fechadas do Operador). */
export async function listarAtividades(fazendaId: string): Promise<Atividade[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(CAMPOS)
    .eq('farm_id', fazendaId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })
  if (error) throw error
  const linhas = data as unknown as Linha[]
  const autores = await nomes(linhas.map((l) => l.created_by))
  return linhas.map((l) => paraAtividade(l, autores))
}

export async function obterAtividade(
  id: string,
): Promise<{ atividade: Atividade; registros: Registro[] } | null> {
  const [{ data: t, error: e1 }, { data: regs, error: e2 }, { data: fotos, error: e3 }] = await Promise.all([
    supabase.from('tasks').select(CAMPOS).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('task_updates')
      .select('id, kind, notes, created_by, created_at')
      .eq('task_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('task_photos')
      .select('id, update_id, path, thumb_path')
      .eq('task_id', id)
      .is('deleted_at', null)
      .order('created_at'),
  ])
  if (e1) throw e1
  if (e2) throw e2
  if (e3) throw e3
  if (!t) return null
  const urls = await assinar(
    fotos.flatMap((f) => [f.path, f.thumb_path]),
    PASTA_FOTOS,
  )
  const linha = t as unknown as Linha
  const autores = await nomes([linha.created_by, ...regs.map((r) => r.created_by)])
  return {
    atividade: paraAtividade(linha, autores),
    registros: regs.map((r) => ({
      id: r.id,
      tipo: r.kind as TipoRegistro,
      obs: r.notes,
      autor: r.created_by ? (autores.get(r.created_by) ?? null) : null,
      em: r.created_at,
      fotos: fotos
        .filter((f) => f.update_id === r.id)
        .map((f) => ({ id: f.id, url: urls.get(f.path) ?? '', miniatura: urls.get(f.thumb_path) ?? '' })),
    })),
  }
}

/** Pessoas com acesso à fazenda (para escolher o responsável). */
export async function listarPessoas(fazendaId: string): Promise<Pessoa[]> {
  const { data, error } = await supabase
    .from('farm_members')
    .select('profiles!farm_members_user_id_fkey(id, full_name, email)')
    .eq('farm_id', fazendaId)
    .is('deleted_at', null)
  if (error) throw error
  return data
    .map((m) => m.profiles)
    .filter((p): p is { id: string; full_name: string; email: string } => p !== null)
    .map((p) => ({ id: p.id, nome: p.full_name || p.email }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

export interface DadosAtividade {
  titulo: string
  descricao: string
  prioridade: Prioridade
  prazo: string
  responsavelId: string
  animalId: string
}

const vazio = (v: string) => (v.trim() === '' ? null : v.trim())

function paraBanco(d: DadosAtividade) {
  return {
    title: d.titulo.trim(),
    description: vazio(d.descricao),
    priority: d.prioridade,
    due_date: vazio(d.prazo),
    assignee_id: vazio(d.responsavelId),
    animal_id: vazio(d.animalId),
  }
}

function traduzir(erro: { code?: string; message?: string }): Error {
  if (erro.code === '23514' || erro.code === '23503') return new Error(erro.message ?? 'Dados inválidos.')
  if (erro.code === '42501')
    return new Error(erro.message?.startsWith('Só ') ? erro.message : 'Você não tem permissão para isso.')
  return new Error('Não foi possível salvar. Tente de novo.')
}

export async function criarAtividade(fazendaId: string, d: DadosAtividade): Promise<string> {
  const id = crypto.randomUUID()
  const { error } = await supabase.from('tasks').insert({ id, farm_id: fazendaId, ...paraBanco(d) })
  if (error) throw traduzir(error)
  return id
}

export async function editarAtividade(id: string, d: DadosAtividade) {
  const { error } = await supabase.from('tasks').update(paraBanco(d)).eq('id', id)
  if (error) throw traduzir(error)
}

/** Exclusão lógica (só Admin/Master): some das listas, mas fica no histórico. */
export async function excluirAtividade(id: string) {
  const { error } = await supabase.from('tasks').update({ deleted_at: new Date().toISOString() }).eq('id', id)
  if (error) throw traduzir(error)
}

export async function registrar(fazendaId: string, tarefaId: string, tipo: TipoRegistro, obs?: string) {
  const { error } = await supabase
    .from('task_updates')
    .insert({ farm_id: fazendaId, task_id: tarefaId, kind: tipo, notes: obs?.trim() ? obs.trim() : null })
  if (error) throw traduzir(error)
}

/** Ordem de exibição: aguardando primeiro, depois prazo mais próximo, depois prioridade. */
export function ordenar(lista: Atividade[]): Atividade[] {
  const pesoStatus: Record<StatusAtividade, number> = {
    aguardando: 0,
    em_andamento: 1,
    pendente: 2,
    concluida: 3,
    cancelada: 4,
  }
  const pesoPrioridade: Record<Prioridade, number> = { urgente: 0, alta: 1, media: 2, baixa: 3 }
  return [...lista].sort(
    (a, b) =>
      pesoStatus[a.status] - pesoStatus[b.status] ||
      (a.prazo ?? '9999').localeCompare(b.prazo ?? '9999') ||
      pesoPrioridade[a.prioridade] - pesoPrioridade[b.prioridade],
  )
}

/** "Vence hoje", "Venceu há 2 dias", "Vence em 5 dias (dd/mm/aaaa)". */
export function textoPrazo(prazo: string, hoje = new Date()): { texto: string; atrasada: boolean } {
  const [a, m, d] = prazo.split('-').map(Number)
  const dias = Math.round(
    (Date.UTC(a, m - 1, d) - Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000,
  )
  if (dias === 0) return { texto: 'Vence hoje', atrasada: false }
  if (dias === 1) return { texto: 'Vence amanhã', atrasada: false }
  if (dias > 1)
    return {
      texto: `Vence em ${dias} dias (${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${a})`,
      atrasada: false,
    }
  return { texto: dias === -1 ? 'Venceu ontem' : `Venceu há ${-dias} dias`, atrasada: true }
}

/**
 * Registra uma execução com fotos. As fotos são enviadas primeiro (se a internet
 * cair, nada fica registrado pela metade); depois o registro e o vínculo.
 * Devolve quantas fotos não puderam ser enviadas.
 */
export async function registrarExecucao(
  fazendaId: string,
  tarefaId: string,
  obs: string,
  arquivos: File[],
  aoProgredir?: (enviadas: number) => void,
): Promise<number> {
  const enviadas: { id: string; path: string; thumbPath: string }[] = []
  let falhas = 0
  for (const arquivo of arquivos.slice(0, MAX_FOTOS)) {
    try {
      enviadas.push(await enviarArquivos(PASTA_FOTOS, fazendaId, tarefaId, arquivo))
    } catch {
      falhas++
    }
    aoProgredir?.(enviadas.length + falhas)
  }
  if (arquivos.length > 0 && enviadas.length === 0) {
    throw new Error('Não foi possível enviar as fotos. Confira a internet e tente de novo.')
  }

  const registroId = crypto.randomUUID()
  const { error } = await supabase.from('task_updates').insert({
    id: registroId,
    farm_id: fazendaId,
    task_id: tarefaId,
    kind: 'execucao',
    notes: obs.trim() ? obs.trim() : null,
  })
  if (error) throw traduzir(error)

  if (enviadas.length > 0) {
    const { error: e2 } = await supabase.from('task_photos').insert(
      enviadas.map((f) => ({
        id: f.id,
        farm_id: fazendaId,
        task_id: tarefaId,
        update_id: registroId,
        path: f.path,
        thumb_path: f.thumbPath,
      })),
    )
    if (e2) throw new Error('A execução foi registrada, mas as fotos não puderam ser anexadas.')
  }
  return falhas
}

/** Remoção lógica da foto (só Admin/Master): some do app, o arquivo continua guardado. */
export async function removerFotoAtividade(fotoId: string) {
  const { error } = await supabase
    .from('task_photos')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', fotoId)
  if (error) throw new Error('Não foi possível remover a foto.')
}
