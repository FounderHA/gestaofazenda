import { hojeISO } from '@/lib/leite'
import { lerNumeroBR } from '@/lib/numero'
import { supabase } from '@/lib/supabase'

/*
 * Finanças (Etapa 12). Somente despesas, lançadas à mão pelo Admin/Master.
 * Competência = mês a que a despesa se refere (guardado como dia 1).
 * Exclusão lógica com motivo.
 */

export interface Categoria {
  id: string
  nome: string
}

export interface Despesa {
  id: string
  data: string
  competencia: string
  descricao: string
  categoria: Categoria
  valor: number
}

export interface DadosDespesa {
  data: string
  /** "YYYY-MM" */
  competencia: string
  descricao: string
  categoriaId: string
  valor: string
}

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

/** 1250.5 → "R$ 1.250,50" */
export function reais(n: number): string {
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Valor digitado ("1.250,50", "R$ 80") → número; vazio → null; inválido → NaN. */
export function lerValor(v: string): number | null {
  return lerNumeroBR(v.replace(/R\$/gi, ''))
}

/** "2026-11" do dia de hoje (ou da data dada). */
export function mesAtual(base = new Date()): string {
  return hojeISO(base).slice(0, 7)
}

/** "2026-11" + 1 → "2026-12"; aceita negativo. */
export function somarMeses(mes: string, n: number): string {
  const [a, m] = mes.split('-').map(Number)
  const total = a * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** "2026-11" → "novembro de 2026"; curto → "nov/26". */
export function nomeMes(mes: string, curto = false): string {
  const [a, m] = mes.split('-').map(Number)
  const nome = MESES[m - 1]
  return curto ? `${nome.slice(0, 3)}/${String(a).slice(2)}` : `${nome} de ${a}`
}

export async function listarCategorias(): Promise<Categoria[]> {
  const { data, error } = await supabase
    .from('expense_categories')
    .select('id, name')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data.map((c) => ({ id: c.id, nome: c.name }))
}

const CAMPOS = 'id, paid_on, competence, description, amount, category:expense_categories (id, name)'

type Linha = {
  id: string
  paid_on: string
  competence: string
  description: string
  amount: number
  category: { id: string; name: string } | null
}

function converter(l: Linha): Despesa {
  return {
    id: l.id,
    data: l.paid_on,
    competencia: l.competence.slice(0, 7),
    descricao: l.description,
    categoria: { id: l.category?.id ?? '', nome: l.category?.name ?? '—' },
    valor: Number(l.amount),
  }
}

/** Despesas com competência entre os meses (inclusive), mais recentes primeiro. */
export async function listarDespesas(fazendaId: string, deMes: string, ateMes: string): Promise<Despesa[]> {
  const { data, error } = await supabase
    .from('expenses')
    .select(CAMPOS)
    .eq('farm_id', fazendaId)
    .is('deleted_at', null)
    .gte('competence', `${deMes}-01`)
    .lte('competence', `${ateMes}-01`)
    .order('paid_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data as Linha[]).map(converter)
}

export async function obterDespesa(id: string): Promise<Despesa | null> {
  const { data, error } = await supabase
    .from('expenses')
    .select(CAMPOS)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error
  return data ? converter(data as Linha) : null
}

function validar(d: DadosDespesa) {
  const valor = lerValor(d.valor)
  if (!d.descricao.trim()) throw new Error('Informe a descrição.')
  if (!d.categoriaId) throw new Error('Escolha a categoria.')
  if (!d.data) throw new Error('Informe a data do pagamento.')
  if (!/^\d{4}-\d{2}$/.test(d.competencia)) throw new Error('Informe o mês de competência.')
  if (valor === null || Number.isNaN(valor) || valor <= 0) throw new Error('Informe o valor.')
  return {
    paid_on: d.data,
    competence: `${d.competencia}-01`,
    description: d.descricao.trim(),
    category_id: d.categoriaId,
    amount: Math.round(valor * 100) / 100,
  }
}

function erroBanco(error: { code?: string }): Error {
  if (error.code === '42501') return new Error('Sem permissão.')
  if (error.code === '23514') return new Error('Confira os dados (valor e categoria).')
  return new Error('Não foi possível salvar. Tente de novo.')
}

/** Cria (sem id) ou altera a despesa. Devolve o id. */
export async function salvarDespesa(fazendaId: string, d: DadosDespesa, id?: string): Promise<string> {
  const campos = validar(d)
  if (id) {
    const { error } = await supabase.from('expenses').update(campos).eq('id', id)
    if (error) throw erroBanco(error)
    return id
  }
  const novo = crypto.randomUUID()
  const { error } = await supabase.from('expenses').insert({ id: novo, farm_id: fazendaId, ...campos })
  if (error) throw erroBanco(error)
  return novo
}

export async function excluirDespesa(id: string, motivo: string) {
  if (!motivo.trim()) throw new Error('Informe o motivo.')
  const { error } = await supabase
    .from('expenses')
    .update({ deleted_at: new Date().toISOString(), deleted_reason: motivo.trim() })
    .eq('id', id)
  if (error) throw erroBanco(error)
}

/** Total por categoria, do maior para o menor. */
export function totalPorCategoria(lista: Despesa[]): { categoria: Categoria; total: number }[] {
  const mapa = new Map<string, { categoria: Categoria; total: number }>()
  for (const d of lista) {
    const atual = mapa.get(d.categoria.id) ?? { categoria: d.categoria, total: 0 }
    atual.total += d.valor
    mapa.set(d.categoria.id, atual)
  }
  return [...mapa.values()].sort((a, b) => b.total - a.total)
}

/** Total por mês de competência ("YYYY-MM" → valor). */
export function totalPorMes(lista: Despesa[]): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const d of lista) mapa.set(d.competencia, (mapa.get(d.competencia) ?? 0) + d.valor)
  return mapa
}
