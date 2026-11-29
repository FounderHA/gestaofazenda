import { assinar, enviarArquivos } from '@/lib/fotos'
import { lerNumeroBR } from '@/lib/numero'
import { supabase } from '@/lib/supabase'

/*
 * Estoque (Etapa 9). Itens por fazenda (só o Master cadastra); o saldo e o
 * último custo vêm das movimentações (imutáveis): inicial, entrada, saída, ajuste.
 */

const PASTA_NOTAS = 'notas-fiscais'

export type TipoMovimento = 'inicial' | 'entrada' | 'saida' | 'ajuste'

export const NOME_MOVIMENTO: Record<TipoMovimento, string> = {
  inicial: 'Estoque inicial',
  entrada: 'Entrada',
  saida: 'Saída',
  ajuste: 'Ajuste',
}

export interface OpcaoLista {
  id: string
  nome: string
  sigla?: string
}

export interface Item {
  id: string
  nome: string
  tipo: OpcaoLista
  unidade: OpcaoLista
  ideal: number | null
  minimo: number | null
  saldo: number
  custo: number | null
}

export type AlertaItem = 'negativo' | 'abaixo' | null

export interface Movimento {
  id: string
  tipo: TipoMovimento
  quantidade: number
  custo: number | null
  dataCompra: string | null
  fornecedor: string | null
  notaNumero: string | null
  notaUrl: string | null
  notaMini: string | null
  obs: string | null
  autor: string | null
  em: string
}

export interface Fornecedor {
  id: string
  nome: string
  documento: string | null
  telefone: string | null
  cidade: string | null
  obs: string | null
  ativo: boolean
}

/** "negativo" (saldo < 0), "abaixo" (≤ mínimo) ou null. */
export function alerta(i: Pick<Item, 'saldo' | 'minimo'>): AlertaItem {
  if (i.saldo < 0) return 'negativo'
  if (i.minimo !== null && i.saldo <= i.minimo) return 'abaixo'
  return null
}

/** Número digitado no padrão brasileiro ("1.000" = mil). Vazio → null; inválido → NaN. */
export const lerNumero = (v: string) => lerNumeroBR(v)

/** 1250.5 → "1.250,5" (até 3 casas). */
export function quantidadeBR(n: number): string {
  return n.toLocaleString('pt-BR', { maximumFractionDigits: 3 })
}

const CAMPOS_ITEM =
  'id, name, ideal_qty, min_qty, quantity, last_unit_cost, stock_types(id, name), units(id, name, abbreviation)'

type LinhaItem = {
  id: string
  name: string
  ideal_qty: number | null
  min_qty: number | null
  quantity: number
  last_unit_cost: number | null
  stock_types: { id: string; name: string } | null
  units: { id: string; name: string; abbreviation: string } | null
}

const numOuNull = (v: number | string | null) => (v === null ? null : Number(v))

function paraItem(l: LinhaItem): Item {
  return {
    id: l.id,
    nome: l.name,
    tipo: { id: l.stock_types?.id ?? '', nome: l.stock_types?.name ?? '' },
    unidade: { id: l.units?.id ?? '', nome: l.units?.name ?? '', sigla: l.units?.abbreviation ?? '' },
    ideal: numOuNull(l.ideal_qty),
    minimo: numOuNull(l.min_qty),
    saldo: Number(l.quantity),
    custo: numOuNull(l.last_unit_cost),
  }
}

export async function listarItens(fazendaId: string): Promise<Item[]> {
  const { data, error } = await supabase
    .from('stock_items')
    .select(CAMPOS_ITEM)
    .eq('farm_id', fazendaId)
    .is('deleted_at', null)
    .order('name')
  if (error) throw error
  return (data as unknown as LinhaItem[]).map(paraItem)
}

export async function obterItem(id: string): Promise<{ item: Item; movimentos: Movimento[] } | null> {
  const [{ data: i, error: e1 }, { data: movs, error: e2 }] = await Promise.all([
    supabase.from('stock_items').select(CAMPOS_ITEM).eq('id', id).is('deleted_at', null).maybeSingle(),
    supabase
      .from('stock_movements')
      .select(
        'id, kind, quantity, unit_cost, purchase_date, invoice_number, invoice_path, invoice_thumb_path, notes, created_by, created_at, suppliers(name)',
      )
      .eq('item_id', id)
      .order('created_at', { ascending: false }),
  ])
  if (e1) throw e1
  if (e2) throw e2
  if (!i) return null

  const autores = new Map<string, string>()
  const ids = [...new Set(movs.map((m) => m.created_by).filter((v): v is string => Boolean(v)))]
  if (ids.length > 0) {
    const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', ids)
    data?.forEach((p) => autores.set(p.id, p.full_name || p.email))
  }
  // Só Admin/Master conseguem assinar as notas (o Operador não as vê).
  const caminhos = movs.flatMap((m) => [m.invoice_path, m.invoice_thumb_path]).filter((v): v is string => !!v)
  const urls = await assinar(caminhos, PASTA_NOTAS).catch(() => new Map<string, string>())

  return {
    item: paraItem(i as unknown as LinhaItem),
    movimentos: movs.map((m) => ({
      id: m.id,
      tipo: m.kind as TipoMovimento,
      quantidade: Number(m.quantity),
      custo: numOuNull(m.unit_cost),
      dataCompra: m.purchase_date,
      fornecedor: (m.suppliers as { name: string } | null)?.name ?? null,
      notaNumero: m.invoice_number,
      notaUrl: m.invoice_path ? (urls.get(m.invoice_path) ?? null) : null,
      notaMini: m.invoice_thumb_path ? (urls.get(m.invoice_thumb_path) ?? null) : null,
      obs: m.notes,
      autor: m.created_by ? (autores.get(m.created_by) ?? null) : null,
      em: m.created_at,
    })),
  }
}

export async function listarTipos(): Promise<OpcaoLista[]> {
  const { data, error } = await supabase
    .from('stock_types')
    .select('id, name')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data.map((t) => ({ id: t.id, nome: t.name }))
}

export async function listarUnidades(): Promise<OpcaoLista[]> {
  const { data, error } = await supabase
    .from('units')
    .select('id, name, abbreviation')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data.map((u) => ({ id: u.id, nome: u.name, sigla: u.abbreviation }))
}

export interface DadosItem {
  nome: string
  tipoId: string
  unidadeId: string
  ideal: string
  minimo: string
}

function traduzir(
  erro: { code?: string; message?: string },
  padrao = 'Não foi possível salvar. Tente de novo.',
) {
  if (erro.code === '23505') return new Error('Já existe um item com este nome nesta fazenda.')
  if (erro.code === '23514' || erro.code === '23503') return new Error(erro.message ?? 'Dados inválidos.')
  if (erro.code === '42501')
    return new Error(erro.message?.startsWith('Só ') ? erro.message : 'Você não tem permissão para isso.')
  return new Error(padrao)
}

function itemParaBanco(d: DadosItem) {
  const ideal = lerNumero(d.ideal)
  const minimo = lerNumero(d.minimo)
  if (Number.isNaN(ideal) || Number.isNaN(minimo))
    throw new Error('Confira os números do estoque ideal e mínimo.')
  return { name: d.nome.trim(), type_id: d.tipoId, unit_id: d.unidadeId, ideal_qty: ideal, min_qty: minimo }
}

export async function salvarItem(fazendaId: string, d: DadosItem, id?: string): Promise<string> {
  const dados = itemParaBanco(d)
  if (id) {
    const { error } = await supabase.from('stock_items').update(dados).eq('id', id)
    if (error) throw traduzir(error)
    return id
  }
  const novo = crypto.randomUUID()
  const { error } = await supabase.from('stock_items').insert({ id: novo, farm_id: fazendaId, ...dados })
  if (error) throw traduzir(error)
  return novo
}

/** Exclusão lógica (só Master): some das listas; o histórico continua. */
export async function excluirItem(id: string) {
  const { error } = await supabase
    .from('stock_items')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw traduzir(error, 'Não foi possível excluir.')
}

export interface DadosMovimento {
  tipo: TipoMovimento
  /** Quantidade digitada (sempre positiva; no ajuste, o sentido vem de `aumentar`). */
  quantidade: string
  aumentar?: boolean
  custo?: string
  dataCompra?: string
  fornecedorId?: string
  notaNumero?: string
  notaFoto?: File | null
  obs?: string
}

export async function registrarMovimento(fazendaId: string, itemId: string, d: DadosMovimento) {
  const qtd = lerNumero(d.quantidade)
  if (qtd === null || Number.isNaN(qtd) || qtd < 0 || (qtd === 0 && d.tipo !== 'inicial')) {
    throw new Error('Informe uma quantidade válida.')
  }
  const custo = lerNumero(d.custo ?? '')
  if (Number.isNaN(custo) || (custo !== null && custo < 0)) throw new Error('Confira o custo unitário.')
  const sinal = d.tipo === 'saida' || (d.tipo === 'ajuste' && !d.aumentar) ? -1 : 1
  const texto = (v?: string) => (v && v.trim() ? v.trim() : null)

  let nota: { path: string; thumbPath: string } | null = null
  if (d.tipo === 'entrada' && d.notaFoto) {
    nota = await enviarArquivos(PASTA_NOTAS, fazendaId, itemId, d.notaFoto)
  }

  const { error } = await supabase.from('stock_movements').insert({
    id: crypto.randomUUID(),
    farm_id: fazendaId,
    item_id: itemId,
    kind: d.tipo,
    quantity: sinal * qtd,
    unit_cost: d.tipo === 'inicial' || d.tipo === 'entrada' ? custo : null,
    purchase_date: d.tipo === 'entrada' ? texto(d.dataCompra) : null,
    supplier_id: d.tipo === 'entrada' ? texto(d.fornecedorId) : null,
    invoice_number: d.tipo === 'entrada' ? texto(d.notaNumero) : null,
    invoice_path: nota?.path ?? null,
    invoice_thumb_path: nota?.thumbPath ?? null,
    notes: texto(d.obs),
  })
  if (error) throw traduzir(error)
}

// ---------------------------------------------------------------- Fornecedores
export async function listarFornecedores(incluirInativos = false): Promise<Fornecedor[]> {
  let consulta = supabase
    .from('suppliers')
    .select('id, name, document, phone, city, notes, active')
    .order('name')
  if (!incluirInativos) consulta = consulta.eq('active', true)
  const { data, error } = await consulta
  if (error) throw error
  return data.map((f) => ({
    id: f.id,
    nome: f.name,
    documento: f.document,
    telefone: f.phone,
    cidade: f.city,
    obs: f.notes,
    ativo: f.active,
  }))
}

export interface DadosFornecedor {
  nome: string
  documento: string
  telefone: string
  cidade: string
  obs: string
}

export async function salvarFornecedor(d: DadosFornecedor, id?: string) {
  const v = (s: string) => (s.trim() ? s.trim() : null)
  const dados = {
    name: d.nome.trim(),
    document: v(d.documento),
    phone: v(d.telefone),
    city: v(d.cidade),
    notes: v(d.obs),
  }
  const { error } = id
    ? await supabase.from('suppliers').update(dados).eq('id', id)
    : await supabase.from('suppliers').insert(dados)
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um fornecedor com este nome.')
    throw traduzir(error)
  }
}

export async function ativarFornecedor(id: string, ativo: boolean) {
  const { error } = await supabase.from('suppliers').update({ active: ativo }).eq('id', id)
  if (error) throw traduzir(error)
}

/** Itens do tipo Medicação da fazenda (para a medicação dos animais). */
export async function listarMedicamentos(fazendaId: string): Promise<Item[]> {
  return (await listarItens(fazendaId)).filter((i) => i.tipo.nome === 'Medicação')
}
