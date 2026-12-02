import { lerNumero, quantidadeBR } from '@/lib/estoque'
import { supabase } from '@/lib/supabase'

/* Materiais necessários para executar uma atividade (Etapa 13B). */

export interface Material {
  id: string
  /** Item do estoque (null = escrito livremente). */
  itemId: string | null
  /** Nome do item do estoque ou o texto livre. */
  nome: string
  quantidade: number
  /** Sigla da unidade (do item, ou a escolhida no texto livre). */
  unidade: string | null
  /** Unidade escolhida no texto livre. */
  unidadeId: string | null
  /** Saldo atual no estoque (só para item do estoque). */
  saldo: number | null
  /** Já foi providenciado (comprado) pelo Admin. */
  comprado: boolean
  /** Quem incluiu (id do usuário). */
  criadoPor: string | null
}

/** Material pendente para o Início: de atividade ainda por fazer. */
export interface MaterialPendente extends Material {
  atividade: { id: string; titulo: string }
}

/** Linha do formulário (valores como digitados). */
export interface LinhaMaterial {
  id?: string
  /** '' = escrever livremente. */
  itemId: string
  descricao: string
  unidadeId: string
  quantidade: string
}

const CAMPOS =
  'id, task_id, stock_item_id, description, quantity, unit_id, provided_at, created_by, units(abbreviation), stock_items(name, quantity, units(abbreviation))'

type Linha = {
  id: string
  task_id: string
  stock_item_id: string | null
  description: string | null
  quantity: number | string
  unit_id: string | null
  provided_at: string | null
  created_by: string | null
  units: { abbreviation: string } | null
  stock_items: { name: string; quantity: number | string; units: { abbreviation: string } | null } | null
}

function paraMaterial(l: Linha): Material {
  return {
    id: l.id,
    itemId: l.stock_item_id,
    nome: l.stock_items?.name ?? l.description ?? '',
    quantidade: Number(l.quantity),
    unidade: l.stock_items ? (l.stock_items.units?.abbreviation ?? null) : (l.units?.abbreviation ?? null),
    unidadeId: l.unit_id,
    saldo: l.stock_items ? Number(l.stock_items.quantity) : null,
    comprado: l.provided_at !== null,
    criadoPor: l.created_by,
  }
}

/** "50 m", "2" (sem unidade). */
export function textoQuantidade(m: Pick<Material, 'quantidade' | 'unidade'>): string {
  return m.unidade ? `${quantidadeBR(m.quantidade)} ${m.unidade}` : quantidadeBR(m.quantidade)
}

export async function listarMateriais(tarefaId: string): Promise<Material[]> {
  const { data, error } = await supabase
    .from('task_materials')
    .select(CAMPOS)
    .eq('task_id', tarefaId)
    .order('created_at')
  if (error) throw error
  return (data as unknown as Linha[]).map(paraMaterial)
}

/** Materiais que faltam comprar, das atividades pendentes ou em andamento. */
export async function listarMateriaisPendentes(fazendaId: string): Promise<MaterialPendente[]> {
  const { data, error } = await supabase
    .from('task_materials')
    .select(`${CAMPOS}, tasks!inner(id, title, status, deleted_at)`)
    .eq('farm_id', fazendaId)
    .is('provided_at', null)
    .in('tasks.status', ['pendente', 'em_andamento'])
    .is('tasks.deleted_at', null)
    .order('created_at')
  if (error) throw error
  return (data as unknown as (Linha & { tasks: { id: string; title: string } })[]).map((l) => ({
    ...paraMaterial(l),
    atividade: { id: l.tasks.id, titulo: l.tasks.title },
  }))
}

/** Itens do estoque cujo saldo não cobre o total pedido pelas atividades. */
export function itensEmFalta(materiais: Material[]): Set<string> {
  const total = new Map<string, number>()
  const saldo = new Map<string, number>()
  for (const m of materiais) {
    if (!m.itemId || m.saldo === null) continue
    total.set(m.itemId, (total.get(m.itemId) ?? 0) + m.quantidade)
    saldo.set(m.itemId, m.saldo)
  }
  return new Set([...total].filter(([id, t]) => (saldo.get(id) ?? 0) < t).map(([id]) => id))
}

export function paraLinha(m: Material): LinhaMaterial {
  return {
    id: m.id,
    itemId: m.itemId ?? '',
    descricao: m.itemId ? '' : m.nome,
    unidadeId: m.unidadeId ?? '',
    quantidade: quantidadeBR(m.quantidade),
  }
}

/** Mensagem do primeiro problema nas linhas, ou null se estão todas certas. */
export function validarLinhas(linhas: LinhaMaterial[]): string | null {
  for (const l of linhas) {
    if (!l.itemId && !l.descricao.trim()) return 'Escolha o item do estoque ou escreva o material.'
    const q = lerNumero(l.quantidade)
    if (q === null || !(q > 0)) return 'Informe a quantidade de cada material (maior que zero).'
  }
  return null
}

function paraBanco(l: LinhaMaterial) {
  const livre = !l.itemId
  return {
    stock_item_id: livre ? null : l.itemId,
    description: livre ? l.descricao.trim() : null,
    unit_id: livre && l.unidadeId ? l.unidadeId : null,
    quantity: lerNumero(l.quantidade)!,
  }
}

function traduzir(erro: { code?: string; message?: string }): Error {
  if (erro.code === '23514') return new Error(erro.message ?? 'Material inválido.')
  if (erro.code === '42501') return new Error('Você não tem permissão para alterar os materiais.')
  return new Error('Não foi possível salvar os materiais. Tente de novo.')
}

/**
 * Grava as linhas do formulário: remove as que saíram, atualiza as que já
 * existiam e inclui as novas.
 */
export async function salvarMateriais(
  fazendaId: string,
  tarefaId: string,
  linhas: LinhaMaterial[],
  antes: Material[] = [],
) {
  const ficam = new Set(linhas.map((l) => l.id).filter(Boolean))
  const remover = antes.filter((m) => !ficam.has(m.id)).map((m) => m.id)
  if (remover.length > 0) {
    const { error } = await supabase.from('task_materials').delete().in('id', remover)
    if (error) throw traduzir(error)
  }
  for (const l of linhas.filter((x) => x.id)) {
    const original = antes.find((m) => m.id === l.id)
    const novo = paraBanco(l)
    if (original) {
      const velho = paraBanco(paraLinha(original))
      if (JSON.stringify(velho) === JSON.stringify(novo)) continue
    }
    const { error } = await supabase.from('task_materials').update(novo).eq('id', l.id!)
    if (error) throw traduzir(error)
  }
  const novas = linhas.filter((x) => !x.id)
  if (novas.length > 0) {
    const { error } = await supabase
      .from('task_materials')
      .insert(novas.map((l) => ({ farm_id: fazendaId, task_id: tarefaId, ...paraBanco(l) })))
    if (error) throw traduzir(error)
  }
}

/** Inclui materiais numa atividade aberta (qualquer pessoa da fazenda). */
export async function incluirMateriais(fazendaId: string, tarefaId: string, linhas: LinhaMaterial[]) {
  await salvarMateriais(
    fazendaId,
    tarefaId,
    linhas.map((l) => ({ ...l, id: undefined })),
  )
}

/** Admin/Master: marca (ou desmarca) o material como comprado. */
export async function marcarComprado(id: string, comprado: boolean) {
  const { error } = await supabase
    .from('task_materials')
    .update({ provided_at: comprado ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw traduzir(error)
}

/** Remove um material (Admin/Master, ou quem incluiu enquanto não foi comprado). */
export async function removerMaterial(id: string) {
  const { data, error } = await supabase.from('task_materials').delete().eq('id', id).select('id')
  if (error) throw traduzir(error)
  if (!data?.length) throw new Error('Você não pode remover este material.')
}

export const LINHA_VAZIA: LinhaMaterial = { itemId: '', descricao: '', unidadeId: '', quantidade: '' }

/** O que foi digitado e ainda não entrou na lista também conta ao salvar. */
export function comRascunho(linhas: LinhaMaterial[], rascunho: LinhaMaterial): LinhaMaterial[] {
  const preenchido = rascunho.itemId || rascunho.descricao.trim() || rascunho.quantidade.trim()
  return preenchido ? [...linhas, rascunho] : linhas
}

/** Quantos materiais faltam em cada atividade (id da atividade → total). */
export function faltasPorAtividade(materiais: MaterialPendente[]): Map<string, MaterialPendente[]> {
  const mapa = new Map<string, MaterialPendente[]>()
  for (const m of materiais) mapa.set(m.atividade.id, [...(mapa.get(m.atividade.id) ?? []), m])
  return mapa
}
