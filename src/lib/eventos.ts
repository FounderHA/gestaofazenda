import { lerNumeroBR } from '@/lib/numero'
import { supabase } from '@/lib/supabase'
import type { Situacao } from '@/lib/rebanho'

/* Eventos do animal (Etapa 7B): situação, reprodução, parto e observações. */

export type TipoEvento =
  'situacao' | 'inseminacao' | 'diagnostico' | 'parto' | 'observacao' | 'pesagem' | 'medicacao'

export interface Evento {
  id: string
  tipo: TipoEvento
  data: string
  novaSituacao: Situacao | null
  comprador: string | null
  peso: number | null
  valor: number | null
  causa: string | null
  semen: { id: string; codigo: string; touro: string } | null
  inseminador: string | null
  previsaoParto: string | null
  prenhe: boolean | null
  medicamento: string | null
  dose: string | null
  bezerro: { id: string; codigo: string; nome: string | null; marcacao: string | null } | null
  obs: string | null
  autor: string | null
  criadoEm: string
  /** Lote de IATF ligado ao evento. */
  loteId: string | null
}

type Linha = {
  id: string
  kind: string
  occurred_on: string
  new_status: string | null
  buyer: string | null
  weight_kg: number | null
  price: number | null
  cause: string | null
  inseminator: string | null
  expected_calving: string | null
  pregnant: boolean | null
  medication: string | null
  dose: string | null
  notes: string | null
  created_by: string | null
  created_at: string
  repro_batch_id: string | null
  semen: { id: string; code: string; bull_name: string } | null
  calf: { id: string; code: string; name: string | null; marking_number: string | null } | null
}

const CAMPOS =
  'id, kind, occurred_on, new_status, buyer, weight_kg, price, cause, inseminator, expected_calving, pregnant, medication, dose, notes, created_by, created_at, repro_batch_id, semen(id, code, bull_name), calf:animals!animal_events_calf_id_fkey(id, code, name, marking_number)'

/** Histórico do animal, do mais recente para o mais antigo. */
export async function listarEventos(animalId: string): Promise<Evento[]> {
  const { data, error } = await supabase
    .from('animal_events')
    .select(CAMPOS)
    .eq('animal_id', animalId)
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
  if (error) throw error
  const linhas = data as unknown as Linha[]

  // Nome de quem lançou (perfis visíveis pelo RLS: colegas da fazenda e o Master).
  const ids = [...new Set(linhas.map((l) => l.created_by).filter((v): v is string => Boolean(v)))]
  const nomes = new Map<string, string>()
  if (ids.length) {
    const { data: perfis } = await supabase.from('profiles').select('id, full_name, email').in('id', ids)
    perfis?.forEach((p) => nomes.set(p.id, p.full_name || p.email))
  }

  return linhas.map((l) => ({
    id: l.id,
    tipo: l.kind as TipoEvento,
    data: l.occurred_on,
    novaSituacao: l.new_status as Situacao | null,
    comprador: l.buyer,
    peso: l.weight_kg === null ? null : Number(l.weight_kg),
    valor: l.price === null ? null : Number(l.price),
    causa: l.cause,
    semen: l.semen ? { id: l.semen.id, codigo: l.semen.code, touro: l.semen.bull_name } : null,
    inseminador: l.inseminator,
    previsaoParto: l.expected_calving,
    prenhe: l.pregnant,
    medicamento: l.medication,
    dose: l.dose,
    bezerro: l.calf
      ? { id: l.calf.id, codigo: l.calf.code, nome: l.calf.name, marcacao: l.calf.marking_number }
      : null,
    obs: l.notes,
    autor: l.created_by ? (nomes.get(l.created_by) ?? null) : null,
    criadoEm: l.created_at,
    loteId: l.repro_batch_id,
  }))
}

export type NovoEvento =
  | {
      tipo: 'situacao'
      data: string
      novaSituacao: Situacao
      comprador?: string
      peso?: string
      valor?: string
      causa?: string
      obs?: string
    }
  | { tipo: 'inseminacao'; data: string; semenId: string; inseminador?: string; obs?: string }
  | { tipo: 'diagnostico'; data: string; prenhe: boolean; obs?: string }
  | { tipo: 'observacao'; data: string; obs: string }
  | { tipo: 'pesagem'; data: string; peso: string; obs?: string }
  | {
      tipo: 'medicacao'
      data: string
      medicamento: string
      itemEstoqueId?: string
      dose?: string
      obs?: string
    }

const vazio = (v?: string) => (v === undefined || v.trim() === '' ? null : v.trim())
/** Número digitado no padrão brasileiro ("4.200" = quatro mil e duzentos). */
const numero = (v?: string) => lerNumeroBR(v)

export async function registrarEvento(fazendaId: string, animalId: string, e: NovoEvento) {
  const base = {
    farm_id: fazendaId,
    animal_id: animalId,
    kind: e.tipo,
    occurred_on: e.data,
    notes: vazio(e.obs),
  }
  const extra =
    e.tipo === 'situacao'
      ? {
          new_status: e.novaSituacao,
          buyer: vazio(e.comprador),
          weight_kg: numero(e.peso),
          price: numero(e.valor),
          cause: vazio(e.causa),
        }
      : e.tipo === 'inseminacao'
        ? { semen_id: e.semenId, inseminator: vazio(e.inseminador) }
        : e.tipo === 'diagnostico'
          ? { pregnant: e.prenhe }
          : e.tipo === 'pesagem'
            ? { weight_kg: numero(e.peso) }
            : e.tipo === 'medicacao'
              ? {
                  medication: vazio(e.medicamento),
                  dose: vazio(e.dose),
                  stock_item_id: e.itemEstoqueId ?? null,
                }
              : {}
  const { error } = await supabase.from('animal_events').insert({ ...base, ...extra })
  if (error) {
    // As regras do banco já respondem em português (ex.: "Este sêmen não tem mais doses.").
    if (error.code === '23514' || error.code === '23503') throw new Error(error.message)
    if (error.code === '42501') throw new Error('Você não tem permissão para lançar eventos.')
    throw new Error('Não foi possível salvar. Tente de novo.')
  }
}

// ---------------------------------------------------------------------- Sêmen
export interface Semen {
  id: string
  codigo: string
  touro: string
  registro: string | null
  racaId: string | null
  racaNome: string | null
  fornecedor: string | null
  compra: string | null
  compradas: number
  saldo: number
}

export async function listarSemen(fazendaId: string): Promise<Semen[]> {
  const [{ data: s, error: e1 }, { data: saldos, error: e2 }] = await Promise.all([
    supabase
      .from('semen')
      .select(
        'id, code, bull_name, bull_registry, breed_id, supplier, purchase_date, doses_purchased, breeds(name)',
      )
      .eq('farm_id', fazendaId)
      .is('deleted_at', null)
      .order('code'),
    supabase.from('semen_balance').select('id, doses_left').eq('farm_id', fazendaId),
  ])
  if (e1) throw e1
  if (e2) throw e2
  const saldo = new Map(saldos.map((b) => [b.id, b.doses_left ?? 0]))
  return s.map((x) => ({
    id: x.id,
    codigo: x.code,
    touro: x.bull_name,
    registro: x.bull_registry,
    racaId: x.breed_id,
    racaNome: x.breeds?.name ?? null,
    fornecedor: x.supplier,
    compra: x.purchase_date,
    compradas: x.doses_purchased,
    saldo: saldo.get(x.id) ?? x.doses_purchased,
  }))
}

export interface DadosSemen {
  codigo: string
  touro: string
  registro: string
  racaId: string
  fornecedor: string
  compra: string
  compradas: string
}

export async function salvarSemen(fazendaId: string, d: DadosSemen, id?: string) {
  const linha = {
    code: d.codigo.trim(),
    bull_name: d.touro.trim(),
    bull_registry: vazio(d.registro),
    breed_id: vazio(d.racaId),
    supplier: vazio(d.fornecedor),
    purchase_date: vazio(d.compra),
    doses_purchased: Number(d.compradas),
  }
  const { error } = id
    ? await supabase.from('semen').update(linha).eq('id', id)
    : await supabase.from('semen').insert({ ...linha, farm_id: fazendaId })
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um sêmen com este código nesta fazenda.')
    if (error.code === '23514')
      throw new Error('Confira os campos: código, touro e doses (1 ou mais) são obrigatórios.')
    throw new Error('Não foi possível salvar o sêmen.')
  }
}

// ---------------------------------------------------------- Próximos partos
export interface PartoPrevisto {
  animalId: string
  previsao: string
}

/** Fêmeas prenhas com parto previsto até `dias` dias a partir de hoje. */
export async function proximosPartos(fazendaId: string, dias = 30): Promise<PartoPrevisto[]> {
  const [{ data: prenhas, error: e1 }, { data: insem, error: e2 }] = await Promise.all([
    supabase
      .from('animals')
      .select('id')
      .eq('farm_id', fazendaId)
      .eq('status', 'na_fazenda')
      .eq('repro_status', 'prenha')
      .is('deleted_at', null),
    supabase
      .from('animal_events')
      .select('animal_id, expected_calving')
      .eq('farm_id', fazendaId)
      .eq('kind', 'inseminacao')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false }),
  ])
  if (e1) throw e1
  if (e2) throw e2
  const ultima = new Map<string, string>()
  insem.forEach((i) => {
    if (i.expected_calving && !ultima.has(i.animal_id)) ultima.set(i.animal_id, i.expected_calving)
  })
  const limite = new Date()
  limite.setDate(limite.getDate() + dias)
  const limiteISO = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, '0')}-${String(limite.getDate()).padStart(2, '0')}`
  return prenhas
    .map((p) => ({ animalId: p.id, previsao: ultima.get(p.id) ?? '' }))
    .filter((p) => p.previsao && p.previsao <= limiteISO)
    .sort((a, b) => a.previsao.localeCompare(b.previsao))
}

/** Dias entre hoje e a data (negativo = atrasado). */
export function diasAte(iso: string, hoje = new Date()): number {
  const [a, m, d] = iso.split('-').map(Number)
  const alvo = Date.UTC(a, m - 1, d)
  const base = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((alvo - base) / 86400000)
}

export function dinheiro(valor: number): string {
  return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
