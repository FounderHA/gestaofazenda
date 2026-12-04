import { lerNumeroBR } from '@/lib/numero'
import { supabase } from '@/lib/supabase'

/*
 * Leite (Etapa 10). Lançamentos imutáveis no tanque: produção (+), venda e
 * perda (−, "zerar montante"), ajuste (±, só Admin) e correção (±, só Admin,
 * ligada a uma produção lançada errada). Montante = soma.
 */

export type TipoLeite = 'producao' | 'venda' | 'perda' | 'ajuste' | 'correcao'

export const NOME_TIPO_LEITE: Record<TipoLeite, string> = {
  producao: 'Produção',
  venda: 'Venda',
  perda: 'Perda',
  ajuste: 'Ajuste',
  correcao: 'Correção',
}

/** Domingo = 0 … sábado = 6 (como no banco). */
export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const

export interface Lancamento {
  id: string
  tipo: TipoLeite
  litros: number
  data: string
  obs: string | null
  autor: string | null
  em: string
  /** Na correção: a produção que ela corrige. */
  corrigeId: string | null
}

export function hojeISO(base = new Date()): string {
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`
}

/** "1.250,5 L" */
export function litrosBR(n: number): string {
  return `${n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} L`
}

export async function listarLancamentos(fazendaId: string, dias = 60): Promise<Lancamento[]> {
  const desde = new Date()
  desde.setDate(desde.getDate() - dias)
  const { data, error } = await supabase
    .from('milk_entries')
    .select('id, kind, liters, occurred_on, notes, created_by, created_at, corrects_id')
    .eq('farm_id', fazendaId)
    .gte('occurred_on', hojeISO(desde))
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  const ids = [...new Set(data.map((l) => l.created_by).filter((v): v is string => Boolean(v)))]
  const autores = new Map<string, string>()
  if (ids.length > 0) {
    const { data: perfis } = await supabase.from('profiles').select('id, full_name, email').in('id', ids)
    perfis?.forEach((p) => autores.set(p.id, p.full_name || p.email))
  }
  return data.map((l) => ({
    id: l.id,
    tipo: l.kind as TipoLeite,
    litros: Number(l.liters),
    data: l.occurred_on,
    obs: l.notes,
    autor: l.created_by ? (autores.get(l.created_by) ?? null) : null,
    em: l.created_at,
    corrigeId: l.corrects_id,
  }))
}

export async function obterMontante(fazendaId: string): Promise<number> {
  const { data, error } = await supabase.rpc('milk_balance', { p_farm: fazendaId })
  if (error) throw error
  return Number(data ?? 0)
}

export async function obterDiasOrdenha(fazendaId: string): Promise<number[]> {
  const { data, error } = await supabase.from('farms').select('milking_weekdays').eq('id', fazendaId).single()
  if (error) throw error
  return [...data.milking_weekdays].sort()
}

export async function salvarDiasOrdenha(fazendaId: string, dias: number[]) {
  const { error } = await supabase
    .from('farms')
    .update({ milking_weekdays: [...dias].sort() })
    .eq('id', fazendaId)
  if (error) throw new Error('Não foi possível salvar os dias de ordenha.')
}

/** Produção estimada para a data: soma das médias dos animais ativos, se for dia de ordenha. */
export function estimativa(
  animais: { situacao: string; leite: number | null }[],
  diasOrdenha: number[],
  data = new Date(),
): number {
  if (!diasOrdenha.includes(data.getDay())) return 0
  return animais.filter((a) => a.situacao === 'na_fazenda').reduce((t, a) => t + (a.leite ?? 0), 0)
}

export interface NovoLancamento {
  tipo: TipoLeite
  /** Sempre positiva; o sinal vem do tipo (no ajuste, de `aumentar`). */
  litros: string
  aumentar?: boolean
  data?: string
  obs?: string
}

export async function lancar(fazendaId: string, n: NovoLancamento) {
  const litros = lerNumeroBR(n.litros)
  if (litros === null || Number.isNaN(litros) || litros <= 0) throw new Error('Informe os litros.')
  const sinal = n.tipo === 'producao' || (n.tipo === 'ajuste' && n.aumentar) ? 1 : -1
  const { error } = await supabase.from('milk_entries').insert({
    id: crypto.randomUUID(),
    farm_id: fazendaId,
    kind: n.tipo,
    liters: sinal * litros,
    occurred_on: n.data || hojeISO(),
    notes: n.obs?.trim() ? n.obs.trim() : null,
  })
  if (error) {
    if (error.code === '42501')
      throw new Error(error.message.startsWith('Só ') ? error.message : 'Sem permissão.')
    if (error.code === '23514') throw new Error('Confira os dados (litros e data não podem ser no futuro).')
    throw new Error('Não foi possível salvar. Tente de novo.')
  }
}

/** Produção lançada por dia (YYYY-MM-DD → litros), já com as correções. */
export function producaoPorDia(lista: Lancamento[]): Map<string, number> {
  const mapa = new Map<string, number>()
  for (const l of lista)
    if (l.tipo === 'producao' || l.tipo === 'correcao') mapa.set(l.data, (mapa.get(l.data) ?? 0) + l.litros)
  return mapa
}

/** Valor atual de uma produção: o lançado mais as correções dela. */
export function valorCorrigido(lista: Lancamento[], producao: Lancamento): number {
  return lista.filter((l) => l.corrigeId === producao.id).reduce((t, l) => t + l.litros, producao.litros)
}

/** Corrige uma produção lançada errada: grava a diferença ligada a ela. */
export async function corrigirProducao(
  fazendaId: string,
  producao: Lancamento,
  atual: number,
  certo: string,
) {
  const valor = lerNumeroBR(certo)
  if (valor === null || Number.isNaN(valor) || valor < 0) throw new Error('Informe o valor certo em litros.')
  const diferenca = Math.round((valor - atual) * 100) / 100
  if (diferenca === 0) throw new Error('O valor certo é igual ao atual.')
  const { error } = await supabase.from('milk_entries').insert({
    id: crypto.randomUUID(),
    farm_id: fazendaId,
    kind: 'correcao',
    liters: diferenca,
    occurred_on: producao.data,
    corrects_id: producao.id,
    notes: `Correção da produção: ${litrosBR(atual)} → ${litrosBR(valor)}`,
  })
  if (error) {
    if (error.code === '42501' || error.code === '23514') throw new Error(error.message)
    throw new Error('Não foi possível salvar. Tente de novo.')
  }
}

export interface DiaLeite {
  iso: string
  litros: number
  estimado: number
}

const dataDe = (iso: string) => {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d)
}
export const ehDataISO = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(dataDe(v).getTime())

export function somarDias(iso: string, n: number): string {
  const d = dataDe(iso)
  d.setDate(d.getDate() + n)
  return hojeISO(d)
}

/** Soma meses mantendo o dia (31/08 − 6 meses = 28/02, não 03/03). */
export function somarMeses(iso: string, n: number): string {
  const d = dataDe(iso)
  const dia = d.getDate()
  d.setDate(1)
  d.setMonth(d.getMonth() + n)
  const ultimo = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(dia, ultimo))
  return hojeISO(d)
}

/** Período do gráfico: no máximo 6 meses, terminando no máximo hoje. */
export const MESES_MAX_PERIODO = 6

export interface Periodo {
  inicio: string
  fim: string
}

/** Padrão: os últimos 30 dias, contando hoje (ex.: hoje 10/12 → 11/11 a 10/12). */
export function periodoPadrao(hoje = new Date()): Periodo {
  const fim = hojeISO(hoje)
  return { inicio: somarDias(fim, -29), fim }
}

/**
 * Deixa o período válido depois que o usuário mudou uma das datas: o fim não
 * passa de hoje, o início não passa do fim e a distância é de no máximo 6
 * meses. A data que o usuário mexeu é respeitada; a outra é que se ajusta.
 */
export function ajustarPeriodo(p: Periodo, mudou: 'inicio' | 'fim', hoje = new Date()): Periodo {
  const max = hojeISO(hoje)
  let { inicio, fim } = p
  if (fim > max) fim = max
  if (inicio > max) inicio = max
  if (mudou === 'inicio') {
    if (inicio > fim) fim = inicio
    const limite = somarMeses(inicio, MESES_MAX_PERIODO)
    if (fim > limite) fim = limite
  } else {
    if (fim < inicio) inicio = fim
    const limite = somarMeses(fim, -MESES_MAX_PERIODO)
    if (inicio < limite) inicio = limite
  }
  return { inicio, fim }
}

/** Produção (com correções) de um período, para o gráfico. */
export async function listarProducao(fazendaId: string, p: Periodo): Promise<Lancamento[]> {
  const { data, error } = await supabase
    .from('milk_entries')
    .select('id, kind, liters, occurred_on, corrects_id')
    .eq('farm_id', fazendaId)
    .in('kind', ['producao', 'correcao'])
    .gte('occurred_on', p.inicio)
    .lte('occurred_on', p.fim)
  if (error) throw error
  return data.map((l) => ({
    id: l.id,
    tipo: l.kind as TipoLeite,
    litros: Number(l.liters),
    data: l.occurred_on,
    obs: null,
    autor: null,
    em: '',
    corrigeId: l.corrects_id,
  }))
}

/** Produção e estimativa de cada dia do período (do mais antigo ao fim). */
export function historicoPeriodo(
  lista: Lancamento[],
  animais: { situacao: string; leite: number | null }[],
  diasOrdenha: number[],
  p: Periodo,
): DiaLeite[] {
  const porDia = producaoPorDia(lista)
  const dias: DiaLeite[] = []
  for (let iso = p.inicio; iso <= p.fim; iso = somarDias(iso, 1)) {
    dias.push({ iso, litros: porDia.get(iso) ?? 0, estimado: estimativa(animais, diasOrdenha, dataDe(iso)) })
  }
  return dias
}
