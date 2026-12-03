import { lerNumeroBR } from '@/lib/numero'
import { supabase } from '@/lib/supabase'

/*
 * Reprodução — Etapa 1: inseminadores (só o Master cadastra) e modelos de
 * protocolo de IATF (Admin/Master). O modelo tem passos contados a partir do
 * D0; um deles é a IATF. Repasse com touro e diagnóstico são contados em dias
 * depois da IATF.
 */

export interface Inseminador {
  id: string
  nome: string
  ativo: boolean
}

export interface ProdutoPasso {
  itemId: string
  nome: string
  sigla: string
  dose: number
}

export interface Passo {
  dia: number
  nome: string
  ehIatf: boolean
  produtos: ProdutoPasso[]
}

export interface Protocolo {
  id: string
  nome: string
  obs: string | null
  repasse: boolean
  diasRepasse: number | null
  diasDiagnostico: number
  ativo: boolean
  passos: Passo[]
}

// ----------------------------------------------------------------- Inseminadores

export async function listarInseminadores(
  fazendaId: string,
  incluirInativos = false,
): Promise<Inseminador[]> {
  let consulta = supabase.from('inseminators').select('id, name, active').eq('farm_id', fazendaId)
  if (!incluirInativos) consulta = consulta.eq('active', true)
  const { data, error } = await consulta.order('name')
  if (error) throw error
  return data.map((l) => ({ id: l.id, nome: l.name, ativo: l.active }))
}

export async function salvarInseminador(fazendaId: string, nome: string, id?: string) {
  const limpo = nome.trim()
  if (!limpo) throw new Error('Informe o nome do inseminador.')
  const { error } = id
    ? await supabase.from('inseminators').update({ name: limpo }).eq('id', id)
    : await supabase.from('inseminators').insert({ farm_id: fazendaId, name: limpo })
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um inseminador com esse nome nesta fazenda.')
    throw error
  }
}

export async function ativarInseminador(id: string, ativo: boolean) {
  const { error } = await supabase.from('inseminators').update({ active: ativo }).eq('id', id)
  if (error) throw error
}

// -------------------------------------------------------------- Modelos (agenda)

export interface ItemAgenda {
  /** Dia contado a partir do D0. */
  dia: number
  rotulo: string
  tipo: 'passo' | 'iatf' | 'repasse' | 'diagnostico'
}

/** Rótulo curto do dia: "D0", "D11"… */
export const rotuloDia = (dia: number) => `D${dia}`

/**
 * Agenda do modelo em ordem: os passos e, depois da IATF, o repasse com touro
 * (se usado) e o diagnóstico.
 */
export function agendaDoModelo(
  p: Pick<Protocolo, 'passos' | 'repasse' | 'diasRepasse' | 'diasDiagnostico'>,
): ItemAgenda[] {
  const passos = [...p.passos].sort((a, b) => a.dia - b.dia)
  const itens: ItemAgenda[] = passos.map((x) => ({
    dia: x.dia,
    rotulo: x.nome,
    tipo: x.ehIatf ? 'iatf' : 'passo',
  }))
  const iatf = passos.find((x) => x.ehIatf)
  if (!iatf) return itens
  if (p.repasse && p.diasRepasse) {
    itens.push({ dia: iatf.dia + p.diasRepasse, rotulo: 'Repasse: colocar o touro', tipo: 'repasse' })
  }
  itens.push({
    dia: iatf.dia + p.diasDiagnostico,
    rotulo: p.repasse ? 'Tirar o touro e diagnóstico' : 'Diagnóstico de prenhez',
    tipo: 'diagnostico',
  })
  return itens
}

/** Resumo de uma linha: "D0 · D9 · D11 IATF · D18 repasse · D41 diagnóstico". */
export function resumoDoModelo(p: Parameters<typeof agendaDoModelo>[0]): string {
  return agendaDoModelo(p)
    .map((i) => {
      const d = rotuloDia(i.dia)
      if (i.tipo === 'iatf') return `${d} IATF`
      if (i.tipo === 'repasse') return `${d} repasse`
      if (i.tipo === 'diagnostico') return `${d} diagnóstico`
      return d
    })
    .join(' · ')
}

// -------------------------------------------------------------- Modelos (dados)

type LinhaProtocolo = {
  id: string
  name: string
  notes: string | null
  bull_exposure: boolean
  bull_days_after_ai: number | null
  diagnosis_days_after_ai: number
  active: boolean
  repro_protocol_steps: {
    day: number
    name: string
    is_ai: boolean
    repro_step_products: {
      dose_per_animal: number
      stock_items: { id: string; name: string; units: { abbreviation: string } | null } | null
    }[]
  }[]
}

const CAMPOS_PROTOCOLO =
  'id, name, notes, bull_exposure, bull_days_after_ai, diagnosis_days_after_ai, active, repro_protocol_steps(day, name, is_ai, repro_step_products(dose_per_animal, stock_items(id, name, units(abbreviation))))'

function paraProtocolo(l: LinhaProtocolo): Protocolo {
  return {
    id: l.id,
    nome: l.name,
    obs: l.notes,
    repasse: l.bull_exposure,
    diasRepasse: l.bull_days_after_ai,
    diasDiagnostico: l.diagnosis_days_after_ai,
    ativo: l.active,
    passos: l.repro_protocol_steps
      .map((s) => ({
        dia: s.day,
        nome: s.name,
        ehIatf: s.is_ai,
        produtos: s.repro_step_products.map((p) => ({
          itemId: p.stock_items?.id ?? '',
          nome: p.stock_items?.name ?? '',
          sigla: p.stock_items?.units?.abbreviation ?? '',
          dose: Number(p.dose_per_animal),
        })),
      }))
      .sort((a, b) => a.dia - b.dia),
  }
}

export async function listarProtocolos(fazendaId: string): Promise<Protocolo[]> {
  const { data, error } = await supabase
    .from('repro_protocols')
    .select(CAMPOS_PROTOCOLO)
    .eq('farm_id', fazendaId)
    .order('active', { ascending: false })
    .order('name')
  if (error) throw error
  return (data as unknown as LinhaProtocolo[]).map(paraProtocolo)
}

export async function obterProtocolo(id: string): Promise<Protocolo | null> {
  const { data, error } = await supabase
    .from('repro_protocols')
    .select(CAMPOS_PROTOCOLO)
    .eq('id', id)
    .maybeSingle()
  if (error) throw error
  return data ? paraProtocolo(data as unknown as LinhaProtocolo) : null
}

// ---------------------------------------------------------- Formulário do modelo

export interface ProdutoForm {
  itemId: string
  dose: string
}

export interface PassoForm {
  /** Chave só da tela (React). */
  chave: string
  dia: string
  nome: string
  ehIatf: boolean
  produtos: ProdutoForm[]
}

export interface DadosProtocolo {
  nome: string
  obs: string
  repasse: boolean
  diasRepasse: string
  diasDiagnostico: string
  ativo: boolean
  passos: PassoForm[]
}

let contador = 0
export const novaChave = () => `p${++contador}`

/** Modelo sugerido para um novo cadastro: IATF D0-D9-D11 com repasse no D18. */
export function modeloSugerido(): DadosProtocolo {
  return {
    nome: 'IATF D0-D9-D11',
    obs: '',
    repasse: true,
    diasRepasse: '7',
    diasDiagnostico: '30',
    ativo: true,
    passos: [
      { chave: novaChave(), dia: '0', nome: 'Colocar implante + benzoato', ehIatf: false, produtos: [] },
      {
        chave: novaChave(),
        dia: '9',
        nome: 'Retirar implante + prostaglandina, cipionato e eCG',
        ehIatf: false,
        produtos: [],
      },
      { chave: novaChave(), dia: '11', nome: 'Inseminação (IATF)', ehIatf: true, produtos: [] },
    ],
  }
}

export function paraFormulario(p: Protocolo): DadosProtocolo {
  return {
    nome: p.nome,
    obs: p.obs ?? '',
    repasse: p.repasse,
    diasRepasse: p.diasRepasse === null ? '7' : String(p.diasRepasse),
    diasDiagnostico: String(p.diasDiagnostico),
    ativo: p.ativo,
    passos: p.passos.map((s) => ({
      chave: novaChave(),
      dia: String(s.dia),
      nome: s.nome,
      ehIatf: s.ehIatf,
      produtos: s.produtos.map((x) => ({
        itemId: x.itemId,
        dose: x.dose.toLocaleString('pt-BR', { maximumFractionDigits: 3 }),
      })),
    })),
  }
}

const inteiro = (v: string) => (/^\d+$/.test(v.trim()) ? Number(v.trim()) : NaN)

/** Confere o formulário. Devolve a mensagem do primeiro problema ou null. */
export function problemaDoModelo(d: DadosProtocolo): string | null {
  if (!d.nome.trim()) return 'Informe o nome do modelo.'
  if (d.passos.length === 0) return 'Inclua pelo menos um passo.'
  const dias = d.passos.map((s) => inteiro(s.dia))
  if (dias.some((x) => Number.isNaN(x) || x > 60))
    return 'O dia de cada passo precisa ser um número de 0 a 60.'
  if (new Set(dias).size !== dias.length) return 'Dois passos não podem cair no mesmo dia.'
  if (d.passos.some((s) => !s.nome.trim())) return 'Escreva o que fazer em cada passo.'
  const iatf = d.passos.filter((s) => s.ehIatf)
  if (iatf.length !== 1) return 'Marque qual passo é a inseminação (IATF).'
  const diaIatf = inteiro(iatf[0].dia)
  if (dias.some((x) => x > diaIatf)) return 'A IATF precisa ser o último passo.'
  for (const s of d.passos) {
    const itens = s.produtos.map((p) => p.itemId)
    if (itens.some((x) => !x)) return `Escolha o produto em ${rotuloDia(inteiro(s.dia))}.`
    if (new Set(itens).size !== itens.length) return `Produto repetido em ${rotuloDia(inteiro(s.dia))}.`
    if (s.produtos.some((p) => !(Number(lerNumeroBR(p.dose)) > 0)))
      return `Informe a dose por vaca em ${rotuloDia(inteiro(s.dia))}.`
  }
  const diag = inteiro(d.diasDiagnostico)
  if (Number.isNaN(diag) || diag < 20 || diag > 120)
    return 'O diagnóstico precisa ser de 20 a 120 dias depois da IATF.'
  if (d.repasse) {
    const rep = inteiro(d.diasRepasse)
    if (Number.isNaN(rep) || rep < 1 || rep > 60)
      return 'O repasse precisa ser de 1 a 60 dias depois da IATF.'
    if (rep >= diag) return 'O repasse precisa começar antes do diagnóstico.'
  }
  return null
}

/** Mesmo formato de Protocolo, para a prévia da agenda enquanto o usuário digita. */
export function previaDoFormulario(d: DadosProtocolo) {
  return {
    repasse: d.repasse && inteiro(d.diasRepasse) > 0,
    diasRepasse: inteiro(d.diasRepasse) || null,
    diasDiagnostico: inteiro(d.diasDiagnostico) || 0,
    passos: d.passos
      .filter((s) => !Number.isNaN(inteiro(s.dia)))
      .map((s) => ({ dia: inteiro(s.dia), nome: s.nome.trim() || '…', ehIatf: s.ehIatf, produtos: [] })),
  }
}

/** Salva o modelo inteiro. Devolve o id. */
export async function salvarProtocolo(fazendaId: string, d: DadosProtocolo, id?: string): Promise<string> {
  const problema = problemaDoModelo(d)
  if (problema) throw new Error(problema)
  const destino = id ?? crypto.randomUUID()
  const { error } = await supabase.rpc('save_repro_protocol', {
    p_id: destino,
    p_farm: fazendaId,
    p_data: {
      name: d.nome.trim(),
      notes: d.obs.trim() || null,
      bull_exposure: d.repasse,
      bull_days_after_ai: d.repasse ? inteiro(d.diasRepasse) : null,
      diagnosis_days_after_ai: inteiro(d.diasDiagnostico),
      active: d.ativo,
      steps: d.passos.map((s) => ({
        day: inteiro(s.dia),
        name: s.nome.trim(),
        is_ai: s.ehIatf,
        products: s.produtos.map((p) => ({ stock_item_id: p.itemId, dose: lerNumeroBR(p.dose) })),
      })),
    },
  })
  if (error) {
    if (error.code === '23505') throw new Error('Já existe um modelo com esse nome nesta fazenda.')
    throw new Error(error.message)
  }
  return destino
}
