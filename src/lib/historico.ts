import { NOME_PRIORIDADE, NOME_STATUS, type Prioridade, type StatusAtividade } from '@/lib/atividades'
import { formatarCodigo } from '@/lib/codigo-animal'
import { NOME_MOVIMENTO, type TipoMovimento } from '@/lib/estoque'
import { DIAS_SEMANA, litrosBR } from '@/lib/leite'
import {
  dataBR,
  NOME_ESTADO,
  NOME_SEXO,
  NOME_SITUACAO,
  type EstadoReprodutivo,
  type Sexo,
  type Situacao,
} from '@/lib/rebanho'
import { supabase } from '@/lib/supabase'

/*
 * Histórico (Etapa 13). Lê a visão public.history (audit_log + app_events) e
 * transforma cada linha numa frase ("lançou produção de leite: 320 L").
 * O RLS deixa só Admin (sua fazenda) e Master (todas) lerem.
 */

export type Modulo = 'rebanho' | 'atividades' | 'leite' | 'estoque' | 'financas' | 'acesso' | 'sistema'

export const MODULOS: { chave: Modulo; rotulo: string; tabelas?: string[] }[] = [
  {
    chave: 'rebanho',
    rotulo: 'Rebanho',
    tabelas: ['animals', 'animal_events', 'animal_photos', 'owners', 'semen', 'breeds'],
  },
  {
    chave: 'atividades',
    rotulo: 'Atividades',
    tabelas: ['tasks', 'task_updates', 'task_photos', 'task_materials'],
  },
  { chave: 'leite', rotulo: 'Leite', tabelas: ['milk_entries'] },
  {
    chave: 'estoque',
    rotulo: 'Estoque',
    tabelas: ['stock_items', 'stock_movements', 'suppliers', 'stock_types', 'units'],
  },
  { chave: 'financas', rotulo: 'Finanças', tabelas: ['expenses', 'expense_categories'] },
  { chave: 'acesso', rotulo: 'Acesso' },
  { chave: 'sistema', rotulo: 'Fazenda e usuários', tabelas: ['farms', 'farm_members', 'profiles'] },
]

function moduloDa(tabela: string | null): Modulo {
  if (!tabela) return 'acesso'
  return MODULOS.find((m) => m.tabelas?.includes(tabela))?.chave ?? 'sistema'
}

export interface Mudanca {
  campo: string
  antes: string
  depois: string
}

export interface Entrada {
  chave: string
  quando: string
  autor: string
  fazenda: string | null
  modulo: Modulo
  texto: string
  nota: string | null
  mudancas: Mudanca[]
}

export interface Filtros {
  /** Dias para trás; 0 = tudo. */
  dias: number
  modulo: Modulo | ''
  pessoa: string
  /** Só Master: todas as fazendas. */
  todas: boolean
}

export interface Pessoa {
  id: string
  nome: string
}

export const POR_PAGINA = 50

type Json = Record<string, unknown>

interface Linha {
  source: string | null
  id: number | null
  occurred_at: string | null
  user_id: string | null
  farm_id: string | null
  table_name: string | null
  operation: string | null
  old_data: unknown
  new_data: unknown
  event_type: string | null
  details: unknown
}

/** Pessoas com acesso à fazenda (para o filtro e para achar os logins delas). */
export async function listarPessoas(fazendaId: string): Promise<Pessoa[]> {
  const { data, error } = await supabase
    .from('farm_members')
    .select('user_id, profile:profiles!farm_members_user_id_fkey (full_name, email)')
    .eq('farm_id', fazendaId)
  if (error) throw error
  const vistos = new Map<string, string>()
  for (const m of data as unknown as {
    user_id: string
    profile: { full_name: string | null; email: string } | null
  }[])
    vistos.set(m.user_id, m.profile?.full_name || m.profile?.email || 'Usuário')
  return [...vistos].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome))
}

export async function listarHistorico(
  fazendaId: string,
  pessoas: Pessoa[],
  f: Filtros,
  pagina: number,
): Promise<{ entradas: Entrada[]; temMais: boolean }> {
  let q = supabase
    .from('history')
    .select(
      'source, id, occurred_at, user_id, farm_id, table_name, operation, old_data, new_data, event_type, details',
    )
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .range(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1)

  if (!f.todas) {
    // Dados da fazenda + eventos sem fazenda (login/logout) de quem tem acesso a ela.
    const ids = pessoas.map((p) => p.id)
    q = ids.length
      ? q.or(`farm_id.eq.${fazendaId},and(farm_id.is.null,source.eq.evento,user_id.in.(${ids.join(',')}))`)
      : q.eq('farm_id', fazendaId)
  }
  if (f.dias > 0) {
    const desde = new Date()
    desde.setDate(desde.getDate() - f.dias)
    q = q.gte('occurred_at', desde.toISOString())
  }
  if (f.pessoa) q = q.eq('user_id', f.pessoa)
  if (f.modulo === 'acesso') q = q.eq('source', 'evento')
  else if (f.modulo) q = q.in('table_name', MODULOS.find((m) => m.chave === f.modulo)!.tabelas!)

  const { data, error } = await q
  if (error) throw error
  const linhas = data as Linha[]
  const nomes = await buscarNomes(linhas)
  return {
    entradas: linhas.map((l) => descrever(l, nomes)).filter((e): e is Entrada => e !== null),
    temMais: linhas.length === POR_PAGINA,
  }
}

// ---------------------------------------------------------------- Nomes

type Nomes = Map<string, string>

const CAMPOS_ID = [
  'animal_id',
  'task_id',
  'item_id',
  'assignee_id',
  'user_id',
  'mother_id',
  'father_id',
  'owner_id',
  'breed_id',
  'category_id',
  'type_id',
  'unit_id',
  'supplier_id',
  'father_semen_id',
  'stock_item_id',
]

async function buscarNomes(linhas: Linha[]): Promise<Nomes> {
  const ids = new Set<string>()
  for (const l of linhas) {
    if (l.user_id) ids.add(l.user_id)
    if (l.farm_id) ids.add(l.farm_id)
    const det = (l.details ?? {}) as Json
    if (typeof det.conta === 'string') ids.add(det.conta)
    for (const d of [l.old_data, l.new_data] as (Json | null)[])
      if (d) for (const c of CAMPOS_ID) if (typeof d[c] === 'string') ids.add(d[c] as string)
  }
  const lista = [...ids]
  const nomes: Nomes = new Map()
  if (!lista.length) return nomes
  const consultas = [
    supabase.from('profiles').select('id, full_name, email').in('id', lista),
    supabase.from('animals').select('id, code, name').in('id', lista),
    supabase.from('tasks').select('id, title').in('id', lista),
    supabase.from('stock_items').select('id, name').in('id', lista),
    supabase.from('farms').select('id, name').in('id', lista),
    supabase.from('owners').select('id, name').in('id', lista),
    supabase.from('breeds').select('id, name').in('id', lista),
    supabase.from('expense_categories').select('id, name').in('id', lista),
    supabase.from('stock_types').select('id, name').in('id', lista),
    supabase.from('units').select('id, name').in('id', lista),
    supabase.from('suppliers').select('id, name').in('id', lista),
    supabase.from('semen').select('id, code, bull_name').in('id', lista),
  ] as const
  const r = await Promise.all(consultas)
  r[0].data?.forEach((p) => nomes.set(p.id, p.full_name || p.email))
  r[1].data?.forEach((a) => nomes.set(a.id, formatarCodigo(a.code) + (a.name ? ` — ${a.name}` : '')))
  r[2].data?.forEach((t) => nomes.set(t.id, `“${t.title}”`))
  for (const i of [3, 4, 5, 6, 7, 8, 9, 10] as const)
    (r[i].data as { id: string; name: string }[] | null)?.forEach((x) => nomes.set(x.id, x.name))
  r[11].data?.forEach((s) => nomes.set(s.id, `${s.code} — ${s.bull_name}`))
  return nomes
}

// ------------------------------------------------------------- Descrição

const ROTULOS: Record<string, string> = {
  name: 'Nome',
  full_name: 'Nome',
  code: 'Código',
  marking_number: 'Nº de marcação',
  title: 'Título',
  description: 'Descrição',
  priority: 'Prioridade',
  due_date: 'Prazo',
  assignee_id: 'Responsável',
  animal_id: 'Animal',
  amount: 'Valor',
  paid_on: 'Data do pagamento',
  competence: 'Competência',
  category_id: 'Categoria',
  type_id: 'Tipo',
  unit_id: 'Unidade',
  min_qty: 'Estoque mínimo',
  ideal_qty: 'Estoque ideal',
  sex: 'Sexo',
  is_matrix: 'Matriz',
  stock_item_id: 'Item do estoque',
  birth_date: 'Nascimento',
  breed_id: 'Raça',
  owner_id: 'Proprietário',
  mother_id: 'Mãe',
  father_id: 'Pai',
  father_semen_id: 'Pai (sêmen)',
  milk_avg_l: 'Média de leite',
  repro_status: 'Estado reprodutivo',
  role: 'Papel',
  milking_weekdays: 'Dias de ordenha',
  active: 'Ativo',
  bull_name: 'Touro',
  doses_purchased: 'Doses compradas',
  city: 'Cidade',
  phone: 'Telefone',
  document: 'Documento',
  notes: 'Observação',
  deleted_at: 'Removido',
  deleted_reason: 'Motivo',
  cancel_reason: 'Motivo do cancelamento',
}

const PAPEL: Record<string, string> = { admin: 'Administrador', operator: 'Operador' }

function formatar(campo: string, v: unknown, nomes: Nomes, tabela: string): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'sim' : 'não'
  if (Array.isArray(v)) {
    if (campo === 'milking_weekdays') return v.map((d) => DIAS_SEMANA[Number(d)]).join(', ') || '—'
    return v.join(', ')
  }
  const t = String(v)
  if (campo === 'deleted_at') return 'sim'
  if (campo.endsWith('_id')) return nomes.get(t) ?? 'outro registro'
  if (campo === 'amount') return reais(Number(t))
  if (campo === 'competence') return `${t.slice(5, 7)}/${t.slice(0, 4)}`
  if (campo === 'milk_avg_l') return `${Number(t).toLocaleString('pt-BR')} L/dia`
  if (campo === 'sex') return NOME_SEXO[t as Sexo] ?? t
  if (campo === 'repro_status') return NOME_ESTADO[t as EstadoReprodutivo] ?? t
  if (campo === 'priority') return NOME_PRIORIDADE[t as Prioridade] ?? t
  if (campo === 'role') return PAPEL[t] ?? t
  if (campo === 'status')
    return tabela === 'tasks' ? (NOME_STATUS[t as StatusAtividade] ?? t) : (NOME_SITUACAO[t as Situacao] ?? t)
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return dataBR(t)
  if (typeof v === 'number') return v.toLocaleString('pt-BR')
  return t
}

function reais(n: number) {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

function mudancas(tabela: string, antes: Json, depois: Json, nomes: Nomes): Mudanca[] {
  const rotulos: Record<string, string> = { ...ROTULOS, status: tabela === 'tasks' ? 'Status' : 'Situação' }
  // Nos itens do estoque, a quantidade muda a cada movimentação (já registrada à parte).
  if (tabela === 'task_materials') rotulos.quantity = 'Quantidade'
  return Object.keys(rotulos)
    .filter((c) => c in depois && JSON.stringify(antes[c]) !== JSON.stringify(depois[c]))
    .map((c) => ({
      campo: rotulos[c],
      antes: formatar(c, antes[c], nomes, tabela),
      depois: formatar(c, depois[c], nomes, tabela),
    }))
}

const ACAO_EVENTO_ANIMAL: Record<string, string> = {
  situacao: 'mudou a situação de',
  inseminacao: 'registrou inseminação em',
  diagnostico: 'registrou diagnóstico em',
  parto: 'registrou parto de',
  observacao: 'anotou observação em',
  pesagem: 'registrou pesagem de',
  medicacao: 'registrou medicação em',
}

const ACAO_REGISTRO: Record<string, string> = {
  execucao: 'registrou execução em',
  pausa: 'pausou',
  conclusao: 'sinalizou conclusão de',
  confirmacao: 'confirmou a conclusão de',
  recusa: 'recusou a conclusão de',
  cancelamento: 'cancelou',
}

const CADASTROS: Record<string, string> = {
  owners: 'o proprietário',
  semen: 'o sêmen',
  breeds: 'a raça',
  suppliers: 'o fornecedor',
  stock_types: 'o tipo de estoque',
  units: 'a unidade',
  expense_categories: 'a categoria de despesa',
}

function nomeDe(d: Json, nomes: Nomes, campo: string, padrao: string) {
  return typeof d[campo] === 'string' ? (nomes.get(d[campo] as string) ?? padrao) : padrao
}

function texto(s: unknown): string | null {
  return typeof s === 'string' && s.trim() ? s.trim() : null
}

/** Frase da linha; null quando a alteração não muda nada que interesse (ex.: tema do app). */
export function descrever(l: Linha, nomes: Nomes): Entrada | null {
  const base = {
    chave: `${l.source}-${l.id}`,
    quando: l.occurred_at ?? '',
    autor: l.user_id ? (nomes.get(l.user_id) ?? 'Usuário') : 'Sistema',
    fazenda: l.farm_id ? (nomes.get(l.farm_id) ?? null) : null,
    modulo: moduloDa(l.table_name),
    nota: null as string | null,
    mudancas: [] as Mudanca[],
  }

  if (l.source === 'evento') {
    const det = (l.details ?? {}) as Json
    const conta =
      typeof det.conta === 'string' ? (nomes.get(det.conta) ?? texto(det.email) ?? 'usuário') : null
    const frases: Record<string, string> = {
      login: 'entrou no app',
      logout: 'saiu do app',
      login_falhou: `tentativa de entrar falhou${texto(det.email) ? ` (${det.email})` : ''}`,
      conta_criada: `criou a conta de ${texto(det.email) ?? conta}`,
      senha_redefinida: `redefiniu a senha de ${conta}`,
      sincronizacao: 'sincronizou os dados',
      cancelamento: 'fez um cancelamento',
      exclusao: 'fez uma exclusão',
    }
    return { ...base, texto: frases[l.event_type ?? ''] ?? l.event_type ?? 'evento', nota: texto(det.motivo) }
  }

  const tabela = l.table_name ?? ''
  const antes = (l.old_data ?? {}) as Json
  const depois = (l.new_data ?? {}) as Json
  const d = l.operation === 'DELETE' ? antes : depois
  const novo = l.operation === 'INSERT'
  const removido = l.operation === 'UPDATE' && !antes.deleted_at && Boolean(depois.deleted_at)
  const lista = l.operation === 'UPDATE' ? mudancas(tabela, antes, depois, nomes) : []
  const verbo = novo ? 'cadastrou' : removido ? 'removeu' : 'alterou'
  const compra = tabela === 'task_materials' && antes.provided_at !== depois.provided_at
  if (l.operation === 'UPDATE' && !removido && lista.length === 0 && !compra) return null

  const animal = nomeDe(d, nomes, 'animal_id', 'um animal')
  const tarefa = nomeDe(d, nomes, 'task_id', 'uma atividade')
  let frase: string
  let nota = texto(d.notes)

  switch (tabela) {
    case 'animals': {
      const nome = formatarCodigo(String(d.code ?? '')) + (d.name ? ` — ${d.name}` : '')
      frase = `${verbo} o animal ${nome}`
      break
    }
    case 'animal_events':
      frase = novo
        ? `${ACAO_EVENTO_ANIMAL[String(d.kind)] ?? 'registrou evento em'} ${animal}`
        : `alterou um registro de ${animal}`
      if (novo && d.kind === 'pesagem' && d.weight_kg)
        frase += ` (${Number(d.weight_kg).toLocaleString('pt-BR')} kg)`
      if (novo && d.kind === 'medicacao' && d.medication) frase += ` (${d.medication})`
      break
    case 'animal_photos':
      frase = novo ? `adicionou foto ao animal ${animal}` : `removeu uma foto do animal ${animal}`
      break
    case 'tasks':
      frase = novo
        ? `criou a atividade “${d.title}”`
        : removido
          ? `excluiu a atividade “${d.title}”`
          : `alterou a atividade “${d.title}”`
      break
    case 'task_updates':
      frase = `${ACAO_REGISTRO[String(d.kind)] ?? 'registrou algo em'} ${tarefa}`
      break
    case 'task_photos':
      frase = novo ? `adicionou foto em ${tarefa}` : `removeu uma foto de ${tarefa}`
      break
    case 'task_materials': {
      const material = d.stock_item_id
        ? nomeDe(d, nomes, 'stock_item_id', 'um item')
        : (texto(d.description) ?? 'um material')
      const qtd = Number(d.quantity).toLocaleString('pt-BR', { maximumFractionDigits: 3 })
      frase =
        l.operation === 'DELETE'
          ? `removeu o material ${material} de ${tarefa}`
          : novo
            ? `incluiu o material ${material} (${qtd}) em ${tarefa}`
            : compra
              ? depois.provided_at
                ? `marcou como comprado o material ${material} de ${tarefa}`
                : `desfez a compra do material ${material} de ${tarefa}`
              : `alterou o material ${material} de ${tarefa}`
      break
    }
    case 'milk_entries': {
      const litros = Math.abs(Number(d.liters))
      const dia = typeof d.occurred_on === 'string' ? ` (dia ${dataBR(d.occurred_on)})` : ''
      frase =
        d.kind === 'producao'
          ? `lançou produção de leite: ${litrosBR(litros)}${dia}`
          : d.kind === 'venda'
            ? `zerou o montante (venda): ${litrosBR(litros)}`
            : d.kind === 'perda'
              ? `zerou o montante (perda): ${litrosBR(litros)}`
              : d.kind === 'correcao'
                ? `corrigiu a produção de leite: ${Number(d.liters) > 0 ? '+' : '−'}${litrosBR(litros)}${dia}`
                : `fez ajuste no leite: ${Number(d.liters) > 0 ? '+' : '−'}${litrosBR(litros)}`
      break
    }
    case 'stock_items':
      frase = `${verbo} o item ${d.name}`
      break
    case 'stock_movements': {
      const q = Number(d.quantity)
      frase = `${NOME_MOVIMENTO[d.kind as TipoMovimento] ?? 'Movimentação'} de ${nomeDe(d, nomes, 'item_id', 'item')}: ${q > 0 ? '+' : '−'}${Math.abs(q).toLocaleString('pt-BR')}`
      frase = frase.charAt(0).toLowerCase() + frase.slice(1)
      frase = `registrou ${frase}`
      break
    }
    case 'expenses':
      frase = novo
        ? `lançou a despesa “${d.description}” (${reais(Number(d.amount))})`
        : removido
          ? `excluiu a despesa “${d.description}”`
          : `alterou a despesa “${d.description}”`
      if (removido) nota = texto(d.deleted_reason)
      break
    case 'farm_members': {
      const pessoa = nomeDe(d, nomes, 'user_id', 'um usuário')
      frase = novo
        ? `deu acesso a ${pessoa} como ${PAPEL[String(d.role)] ?? d.role}`
        : removido
          ? `removeu o acesso de ${pessoa}`
          : `alterou o acesso de ${pessoa}`
      break
    }
    case 'farms':
      frase = novo ? `criou a fazenda ${d.name}` : `alterou a fazenda ${d.name}`
      break
    case 'profiles':
      frase = novo
        ? `conta criada para ${d.full_name || d.email}`
        : `alterou o perfil de ${d.full_name || d.email}`
      break
    default: {
      const rotulo = CADASTROS[tabela] ?? `um registro (${tabela})`
      const nome = d.name ?? d.code
      frase = `${verbo} ${rotulo}${nome ? ` ${nome}` : ''}`
    }
  }

  if (removido) {
    // A remoção já está na frase; não repete "Removido: sim".
    return {
      ...base,
      texto: frase,
      nota,
      mudancas: lista.filter((m) => m.campo !== 'Removido' && m.campo !== 'Motivo'),
    }
  }
  return { ...base, texto: frase, nota, mudancas: lista }
}
