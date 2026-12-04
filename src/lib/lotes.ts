import { formatarCodigo } from '@/lib/codigo-animal'
import { diasAte } from '@/lib/eventos'
import type { Animal, EstadoReprodutivo } from '@/lib/rebanho'
import { agendaDoModelo, type ItemAgenda, type Protocolo } from '@/lib/reproducao'
import { supabase } from '@/lib/supabase'

/*
 * Reprodução — Etapa 2: lotes de IATF. O lote copia o modelo na criação e
 * tem a própria agenda (D0 + dia de cada passo). Marcar um passo comum como
 * feito dá saída no estoque (dose por vaca × vacas no lote). IATF, repasse e
 * diagnóstico têm lançamento próprio nas próximas etapas.
 */

export type StatusLote = 'ativo' | 'encerrado' | 'cancelado'
export type TipoPasso = ItemAgenda['tipo']
export type SituacaoPasso = 'feito' | 'hoje' | 'atrasado' | 'futuro'
/** iatf = prenha da IATF · touro = prenha do touro (repasse) · vazia */
export type ResultadoDiagnostico = 'iatf' | 'touro' | 'vazia'

export const NOME_RESULTADO: Record<ResultadoDiagnostico, string> = {
  iatf: 'Prenha da IATF',
  touro: 'Prenha do touro',
  vazia: 'Vazia',
}

export interface ProdutoLote {
  itemId: string
  nome: string
  sigla: string
  dose: number
}

export interface PassoLote {
  id: string
  dia: number
  nome: string
  tipo: TipoPasso
  data: string
  feitoEm: string | null
  feitoPor: string | null
  produtos: ProdutoLote[]
}

export interface VacaLote {
  id: string
  animalId: string
  codigo: string
  nome: string | null
  marcacao: string | null
  estado: EstadoReprodutivo | null
  semenId: string | null
  saiuEm: string | null
  motivo: string | null
  /** Inseminada na IATF do lote. */
  inseminada: boolean
  /** Ficou com o touro no repasse. */
  comTouro: boolean
  /** Resultado do diagnóstico do lote. */
  diagnostico: ResultadoDiagnostico | null
}

export interface Lote {
  id: string
  nome: string
  modeloNome: string
  inicio: string
  status: StatusLote
  repasse: boolean
  obs: string | null
  inseminador: string | null
  touro: { id: string; codigo: string; nome: string | null } | null
  passos: PassoLote[]
  vacas: VacaLote[]
}

// ------------------------------------------------------------------ Datas

/** "2026-12-01" + 9 → "2026-12-10" */
export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number)
  const x = new Date(Date.UTC(a, m - 1, d + dias))
  return x.toISOString().slice(0, 10)
}

export function hojeISO(base = new Date()): string {
  return `${base.getFullYear()}-${String(base.getMonth() + 1).padStart(2, '0')}-${String(base.getDate()).padStart(2, '0')}`
}

/** "03/12" */
export function diaMes(iso: string): string {
  const [, m, d] = iso.split('-')
  return `${d}/${m}`
}

const SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
/** "qua" */
export function diaSemana(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
}

// ---------------------------------------------------------------- Regras

/** Agenda do modelo com as datas, a partir do D0 escolhido (prévia do novo lote). */
export function agendaComDatas(
  modelo: Pick<Protocolo, 'passos' | 'repasse' | 'diasRepasse' | 'diasDiagnostico'>,
  inicio: string,
) {
  return agendaDoModelo(modelo).map((i) => ({ ...i, data: somarDias(inicio, i.dia) }))
}

export function situacaoPasso(p: Pick<PassoLote, 'data' | 'feitoEm'>, hoje = new Date()): SituacaoPasso {
  if (p.feitoEm) return 'feito'
  const dias = diasAte(p.data, hoje)
  return dias === 0 ? 'hoje' : dias < 0 ? 'atrasado' : 'futuro'
}

/** Primeiro passo ainda não feito (a agenda já vem em ordem). */
export function proximoPasso(l: Pick<Lote, 'passos'>): PassoLote | null {
  return l.passos.find((p) => !p.feitoEm) ?? null
}

export const vacasNoLote = (l: Pick<Lote, 'vacas'>) => l.vacas.filter((v) => !v.saiuEm)

/** Pode entrar num lote: fêmea na fazenda, não prenha e fora de outro lote em andamento. */
export function podeEntrar(a: Animal, emLote: Set<string>): boolean {
  return a.sexo === 'femea' && a.situacao === 'na_fazenda' && a.estado !== 'prenha' && !emLote.has(a.id)
}

/** Doses de cada sêmen escolhidas para as vacas: Map(sêmen → quantidade). */
export function dosesPorSemen(vacas: { semenId: string | null }[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const v of vacas) if (v.semenId) m.set(v.semenId, (m.get(v.semenId) ?? 0) + 1)
  return m
}

export function nomeSugerido(inicio: string): string {
  const [a, m, d] = inicio.split('-')
  return `IATF ${d}/${m}/${a}`
}

// ----------------------------------------------------------------- Dados

type LinhaLote = {
  id: string
  name: string
  protocol_name: string
  start_date: string
  status: string
  bull_exposure: boolean
  notes: string | null
  inseminator: string | null
  bull: { id: string; code: string; name: string | null } | null
  repro_batch_steps: {
    id: string
    day: number
    name: string
    kind: string
    due_on: string
    done_on: string | null
    done_by: string | null
    repro_batch_step_products: {
      dose_per_animal: number
      stock_items: { id: string; name: string; units: { abbreviation: string } | null } | null
    }[]
  }[]
  repro_batch_animals: {
    id: string
    animal_id: string
    semen_id: string | null
    removed_on: string | null
    removed_reason: string | null
    ai_event_id: string | null
    with_bull: boolean
    diagnosis: string | null
    animals: {
      code: string
      name: string | null
      marking_number: string | null
      repro_status: string | null
    } | null
  }[]
}

const CAMPOS_LOTE =
  'id, name, protocol_name, start_date, status, bull_exposure, notes, inseminator, bull:animals!repro_batches_bull_id_fkey(id, code, name), repro_batch_steps(id, day, name, kind, due_on, done_on, done_by, repro_batch_step_products(dose_per_animal, stock_items(id, name, units(abbreviation)))), repro_batch_animals(id, animal_id, semen_id, removed_on, removed_reason, ai_event_id, with_bull, diagnosis, animals!repro_batch_animals_animal_id_fkey(code, name, marking_number, repro_status))'

function paraLote(l: LinhaLote, nomes: Map<string, string>): Lote {
  return {
    id: l.id,
    nome: l.name,
    modeloNome: l.protocol_name,
    inicio: l.start_date,
    status: l.status as StatusLote,
    repasse: l.bull_exposure,
    obs: l.notes,
    inseminador: l.inseminator,
    touro: l.bull ? { id: l.bull.id, codigo: l.bull.code, nome: l.bull.name } : null,
    passos: l.repro_batch_steps
      .map((s) => ({
        id: s.id,
        dia: s.day,
        nome: s.name,
        tipo: s.kind as TipoPasso,
        data: s.due_on,
        feitoEm: s.done_on,
        feitoPor: s.done_by ? (nomes.get(s.done_by) ?? null) : null,
        produtos: s.repro_batch_step_products.map((p) => ({
          itemId: p.stock_items?.id ?? '',
          nome: p.stock_items?.name ?? '',
          sigla: p.stock_items?.units?.abbreviation ?? '',
          dose: Number(p.dose_per_animal),
        })),
      }))
      .sort((a, b) => a.dia - b.dia),
    vacas: l.repro_batch_animals
      .map((v) => ({
        id: v.id,
        animalId: v.animal_id,
        codigo: v.animals?.code ?? '',
        nome: v.animals?.name ?? null,
        marcacao: v.animals?.marking_number ?? null,
        estado: (v.animals?.repro_status ?? null) as EstadoReprodutivo | null,
        semenId: v.semen_id,
        saiuEm: v.removed_on,
        motivo: v.removed_reason,
        inseminada: Boolean(v.ai_event_id),
        comTouro: v.with_bull,
        diagnostico: v.diagnosis as ResultadoDiagnostico | null,
      }))
      .sort(
        (a, b) => Number(Boolean(a.saiuEm)) - Number(Boolean(b.saiuEm)) || a.codigo.localeCompare(b.codigo),
      ),
  }
}

async function nomesDe(ids: (string | null)[]): Promise<Map<string, string>> {
  const unicos = [...new Set(ids.filter((v): v is string => Boolean(v)))]
  const nomes = new Map<string, string>()
  if (unicos.length) {
    const { data } = await supabase.from('profiles').select('id, full_name, email').in('id', unicos)
    data?.forEach((p) => nomes.set(p.id, p.full_name || p.email))
  }
  return nomes
}

export async function listarLotes(fazendaId: string): Promise<Lote[]> {
  const { data, error } = await supabase
    .from('repro_batches')
    .select(CAMPOS_LOTE)
    .eq('farm_id', fazendaId)
    .order('start_date', { ascending: false })
  if (error) throw error
  return (data as unknown as LinhaLote[]).map((l) => paraLote(l, new Map()))
}

export async function obterLote(id: string): Promise<Lote | null> {
  const { data, error } = await supabase.from('repro_batches').select(CAMPOS_LOTE).eq('id', id).maybeSingle()
  if (error) throw error
  if (!data) return null
  const linha = data as unknown as LinhaLote
  return paraLote(linha, await nomesDe(linha.repro_batch_steps.map((s) => s.done_by)))
}

/** Ids das vacas que já estão num lote em andamento. */
export async function vacasEmLotesAtivos(fazendaId: string): Promise<Set<string>> {
  const { data, error } = await supabase
    .from('repro_batch_animals')
    .select('animal_id, repro_batches!inner(status)')
    .eq('farm_id', fazendaId)
    .is('removed_on', null)
    .eq('repro_batches.status', 'ativo')
  if (error) throw error
  return new Set(data.map((x) => x.animal_id))
}

function erroDoBanco(error: { code?: string; message: string }): Error {
  if (error.code === '23514' || error.code === '42501') return new Error(error.message)
  return new Error('Não foi possível salvar. Tente de novo.')
}

export interface DadosLote {
  nome: string
  modeloId: string
  inicio: string
  obs: string
  vacas: { animalId: string; semenId: string }[]
}

export async function criarLote(fazendaId: string, d: DadosLote): Promise<string> {
  if (!d.modeloId) throw new Error('Escolha o modelo de protocolo.')
  if (!d.inicio) throw new Error('Informe a data do D0.')
  if (d.vacas.length === 0) throw new Error('Escolha pelo menos uma vaca.')
  const id = crypto.randomUUID()
  const { error } = await supabase.rpc('create_repro_batch', {
    p_id: id,
    p_farm: fazendaId,
    p_data: {
      name: d.nome.trim() || nomeSugerido(d.inicio),
      protocol_id: d.modeloId,
      start_date: d.inicio,
      notes: d.obs.trim() || null,
      animals: d.vacas.map((v) => ({ animal_id: v.animalId, semen_id: v.semenId || null })),
    },
  })
  if (error) throw erroDoBanco(error)
  return id
}

export async function marcarPassoFeito(passoId: string, data: string) {
  const { error } = await supabase.rpc('complete_repro_batch_step', { p_step: passoId, p_date: data })
  if (error) throw erroDoBanco(error)
}

export async function trocarSemen(vacaLoteId: string, semenId: string) {
  const { error } = await supabase
    .from('repro_batch_animals')
    .update({ semen_id: semenId || null })
    .eq('id', vacaLoteId)
  if (error) throw erroDoBanco(error)
}

export async function tirarDoLote(vacaLoteId: string, data: string, motivo: string) {
  const { error } = await supabase
    .from('repro_batch_animals')
    .update({ removed_on: data, removed_reason: motivo.trim() || null })
    .eq('id', vacaLoteId)
  if (error) throw erroDoBanco(error)
}

export async function incluirNoLote(fazendaId: string, loteId: string, animalId: string, semenId: string) {
  const { error } = await supabase.from('repro_batch_animals').insert({
    farm_id: fazendaId,
    batch_id: loteId,
    animal_id: animalId,
    semen_id: semenId || null,
  })
  if (error) throw erroDoBanco(error)
}

export async function cancelarLote(id: string) {
  const { error } = await supabase.from('repro_batches').update({ status: 'cancelado' }).eq('id', id)
  if (error) throw erroDoBanco(error)
}

// ------------------------------------------------------------- Calendário

export interface ItemCalendario {
  passoId: string
  loteId: string
  loteNome: string
  dia: number
  nome: string
  tipo: TipoPasso
  data: string
  feitoEm: string | null
  vacas: number
}

type LinhaCalendario = {
  id: string
  day: number
  name: string
  kind: string
  due_on: string
  done_on: string | null
  repro_batches: {
    id: string
    name: string
    status: string
    repro_batch_animals: { removed_on: string | null }[]
  } | null
}

/** Todos os passos dos lotes em andamento, em ordem de data (para o calendário do Início). */
export async function listarAgenda(fazendaId: string): Promise<ItemCalendario[]> {
  const { data, error } = await supabase
    .from('repro_batch_steps')
    .select(
      'id, day, name, kind, due_on, done_on, repro_batches!inner(id, name, status, repro_batch_animals(removed_on))',
    )
    .eq('farm_id', fazendaId)
    .eq('repro_batches.status', 'ativo')
    .order('due_on')
  if (error) throw error
  return (data as unknown as LinhaCalendario[]).map((l) => ({
    passoId: l.id,
    loteId: l.repro_batches?.id ?? '',
    loteNome: l.repro_batches?.name ?? '',
    dia: l.day,
    nome: l.name,
    tipo: l.kind as TipoPasso,
    data: l.due_on,
    feitoEm: l.done_on,
    vacas: l.repro_batches?.repro_batch_animals.filter((v) => !v.removed_on).length ?? 0,
  }))
}

/**
 * Dias do mês para a grade do calendário (semanas de domingo a sábado).
 * Os dias de fora do mês vêm como null. mes: 0 = janeiro.
 */
export function gradeDoMes(ano: number, mes: number): (string | null)[][] {
  const primeiro = new Date(Date.UTC(ano, mes, 1)).getUTCDay()
  const total = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate()
  const celulas: (string | null)[] = Array(primeiro).fill(null)
  for (let d = 1; d <= total; d++) {
    celulas.push(`${ano}-${String(mes + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  }
  while (celulas.length % 7) celulas.push(null)
  const semanas: (string | null)[][] = []
  for (let i = 0; i < celulas.length; i += 7) semanas.push(celulas.slice(i, i + 7))
  return semanas
}

export const NOMES_MES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
]

// --------------------------------------------------------- IATF e repasse

export interface DadosIatf {
  data: string
  inseminador: string
  vacas: { id: string; inseminada: boolean; semenId: string }[]
}

/** Lança a IATF: inseminação de cada vaca marcada; as não marcadas saem do lote. */
export async function lancarIatf(passoId: string, d: DadosIatf) {
  if (!d.data) throw new Error('Informe a data da IATF.')
  const semSemen = d.vacas.filter((v) => v.inseminada && !v.semenId).length
  if (semSemen)
    throw new Error(
      semSemen === 1 ? 'Falta escolher o sêmen de 1 vaca.' : `Falta escolher o sêmen de ${semSemen} vacas.`,
    )
  if (!d.vacas.some((v) => v.inseminada)) throw new Error('Marque pelo menos uma vaca inseminada.')
  const { error } = await supabase.rpc('register_repro_batch_ai', {
    p_step: passoId,
    p_date: d.data,
    p_data: {
      inseminator: d.inseminador.trim() || null,
      animals: d.vacas.map((v) => ({ id: v.id, inseminated: v.inseminada, semen_id: v.semenId || null })),
    },
  })
  if (error) throw erroDoBanco(error)
}

/** Lança o repasse: touro do Rebanho e as vacas que ficam com ele. */
export async function lancarRepasse(passoId: string, data: string, touroId: string, vacas: string[]) {
  if (!touroId) throw new Error('Escolha o touro.')
  if (vacas.length === 0) throw new Error('Escolha as vacas que ficam com o touro.')
  const { error } = await supabase.rpc('start_repro_batch_bull', {
    p_step: passoId,
    p_date: data,
    p_data: { bull_id: touroId, animals: vacas },
  })
  if (error) throw erroDoBanco(error)
}

// ------------------------------------------------- Diagnóstico e resultados

/** Lança o diagnóstico do lote (uma resposta por vaca) e encerra o lote. */
export async function lancarDiagnostico(
  passoId: string,
  data: string,
  vacas: { id: string; resultado: ResultadoDiagnostico | '' }[],
) {
  if (!data) throw new Error('Informe a data do diagnóstico.')
  const faltam = vacas.filter((v) => !v.resultado).length
  if (faltam)
    throw new Error(faltam === 1 ? 'Falta o resultado de 1 vaca.' : `Falta o resultado de ${faltam} vacas.`)
  const { error } = await supabase.rpc('register_repro_batch_diagnosis', {
    p_step: passoId,
    p_date: data,
    p_data: { animals: vacas.map((v) => ({ id: v.id, result: v.resultado })) },
  })
  if (error) throw erroDoBanco(error)
}

export interface Contagem {
  prenhas: number
  total: number
}

/** Porcentagem arredondada (0 quando não há vacas). */
export const taxa = (c: Contagem) => (c.total ? Math.round((c.prenhas * 100) / c.total) : 0)

/** Resultado de um lote encerrado: prenhas da IATF, do touro e vazias. */
export function resumoDoLote(vacas: Pick<VacaLote, 'diagnostico' | 'saiuEm'>[]) {
  const d = vacas.filter((v) => !v.saiuEm && v.diagnostico)
  const iatf = d.filter((v) => v.diagnostico === 'iatf').length
  const touro = d.filter((v) => v.diagnostico === 'touro').length
  return { total: d.length, iatf, touro, vazias: d.length - iatf - touro, prenhas: iatf + touro }
}

export interface LinhaResultado {
  loteId: string
  loteNome: string
  inicio: string
  inseminador: string | null
  semen: { id: string; codigo: string; touro: string } | null
  /** Touro do repasse do lote. */
  touro: { id: string; codigo: string; nome: string | null } | null
  comTouro: boolean
  resultado: ResultadoDiagnostico
}

export interface Taxa extends Contagem {
  chave: string
  rotulo: string
}

function agrupar(
  linhas: LinhaResultado[],
  chave: (l: LinhaResultado) => [string, string] | null,
  prenha: (l: LinhaResultado) => boolean,
): Taxa[] {
  const m = new Map<string, Taxa>()
  for (const l of linhas) {
    const k = chave(l)
    if (!k) continue
    const t = m.get(k[0]) ?? { chave: k[0], rotulo: k[1], prenhas: 0, total: 0 }
    t.total++
    if (prenha(l)) t.prenhas++
    m.set(k[0], t)
  }
  return [...m.values()].sort((a, b) => b.total - a.total || a.rotulo.localeCompare(b.rotulo))
}

/**
 * Taxas de prenhez dos lotes encerrados (diagnóstico do lote):
 * - geral e por lote: prenhas (IATF + touro) ÷ vacas diagnosticadas;
 * - sêmen e inseminador: prenhas da IATF ÷ vacas inseminadas;
 * - touro: prenhas do touro ÷ vacas que ficaram com ele e não pegaram a IATF.
 */
export function calcularTaxas(linhas: LinhaResultado[]) {
  const prenhaIatf = (l: LinhaResultado) => l.resultado === 'iatf'
  return {
    geral: {
      total: linhas.length,
      iatf: linhas.filter(prenhaIatf).length,
      touro: linhas.filter((l) => l.resultado === 'touro').length,
    },
    porLote: agrupar(
      linhas,
      (l) => [l.loteId, l.loteNome],
      (l) => l.resultado !== 'vazia',
    ),
    porSemen: agrupar(
      linhas,
      (l) => (l.semen ? [l.semen.id, `${l.semen.codigo} — ${l.semen.touro}`] : null),
      prenhaIatf,
    ),
    porInseminador: agrupar(
      linhas,
      (l) => [l.inseminador ?? '', l.inseminador ?? 'Não informado'],
      prenhaIatf,
    ),
    porTouro: agrupar(
      linhas,
      (l) =>
        l.touro && l.comTouro && l.resultado !== 'iatf'
          ? [l.touro.id, `${formatarCodigo(l.touro.codigo)}${l.touro.nome ? ` — ${l.touro.nome}` : ''}`]
          : null,
      (l) => l.resultado === 'touro',
    ),
  }
}

type LinhaResultadoBanco = {
  diagnosis: string
  with_bull: boolean
  semen: { id: string; code: string; bull_name: string } | null
  repro_batches: {
    id: string
    name: string
    start_date: string
    inseminator: string | null
    bull: { id: string; code: string; name: string | null } | null
  } | null
}

/** Uma linha por vaca diagnosticada nos lotes encerrados da fazenda. */
export async function listarResultados(fazendaId: string): Promise<LinhaResultado[]> {
  const { data, error } = await supabase
    .from('repro_batch_animals')
    .select(
      'diagnosis, with_bull, semen(id, code, bull_name), repro_batches!inner(id, name, start_date, status, inseminator, bull:animals!repro_batches_bull_id_fkey(id, code, name))',
    )
    .eq('farm_id', fazendaId)
    .eq('repro_batches.status', 'encerrado')
    .is('removed_on', null)
    .not('diagnosis', 'is', null)
  if (error) throw error
  return (data as unknown as LinhaResultadoBanco[]).map((l) => ({
    loteId: l.repro_batches?.id ?? '',
    loteNome: l.repro_batches?.name ?? '',
    inicio: l.repro_batches?.start_date ?? '',
    inseminador: l.repro_batches?.inseminator ?? null,
    semen: l.semen ? { id: l.semen.id, codigo: l.semen.code, touro: l.semen.bull_name } : null,
    touro: l.repro_batches?.bull
      ? { id: l.repro_batches.bull.id, codigo: l.repro_batches.bull.code, nome: l.repro_batches.bull.name }
      : null,
    comTouro: l.with_bull,
    resultado: l.diagnosis as ResultadoDiagnostico,
  }))
}

// --------------------------------------------------- Protocolos do animal

export interface ProtocoloDoAnimal {
  loteId: string
  loteNome: string
  inicio: string
  status: StatusLote
  iatfEm: string | null
  semen: string | null
  comTouro: boolean
  resultado: ResultadoDiagnostico | null
  diagnosticoEm: string | null
  saiuEm: string | null
  motivo: string | null
  /** Eventos lançados pelo próprio lote (inseminação e diagnóstico). */
  eventosDoLote: string[]
}

type LinhaProtocoloAnimal = {
  removed_on: string | null
  removed_reason: string | null
  diagnosis: string | null
  with_bull: boolean
  ai_event_id: string | null
  diagnosis_event_id: string | null
  semen: { code: string; bull_name: string } | null
  repro_batches: {
    id: string
    name: string
    start_date: string
    status: string
    repro_batch_steps: { kind: string; done_on: string | null }[]
  } | null
}

/** Lotes de IATF de que o animal participou, do mais recente para o mais antigo. */
export async function protocolosDoAnimal(animalId: string): Promise<ProtocoloDoAnimal[]> {
  const { data, error } = await supabase
    .from('repro_batch_animals')
    .select(
      'removed_on, removed_reason, diagnosis, with_bull, ai_event_id, diagnosis_event_id, semen(code, bull_name), repro_batches!inner(id, name, start_date, status, repro_batch_steps(kind, done_on))',
    )
    .eq('animal_id', animalId)
  if (error) throw error
  return (data as unknown as LinhaProtocoloAnimal[])
    .map((l) => {
      const passo = (k: string) =>
        l.repro_batches?.repro_batch_steps.find((s) => s.kind === k)?.done_on ?? null
      return {
        loteId: l.repro_batches?.id ?? '',
        loteNome: l.repro_batches?.name ?? '',
        inicio: l.repro_batches?.start_date ?? '',
        status: (l.repro_batches?.status ?? 'ativo') as StatusLote,
        iatfEm: l.ai_event_id ? passo('iatf') : null,
        semen: l.semen ? `${l.semen.code} — ${l.semen.bull_name}` : null,
        comTouro: l.with_bull,
        resultado: l.diagnosis as ResultadoDiagnostico | null,
        diagnosticoEm: l.diagnosis ? passo('diagnostico') : null,
        saiuEm: l.removed_on,
        motivo: l.removed_reason,
        eventosDoLote: [l.ai_event_id, l.diagnosis_event_id].filter((x): x is string => Boolean(x)),
      }
    })
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
}
