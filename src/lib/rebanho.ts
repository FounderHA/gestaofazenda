import { gerarCodigo } from '@/lib/codigo-animal'
import { supabase } from '@/lib/supabase'

/* Rebanho: leitura e gravação de animais (Etapa 7A). */

export type Sexo = 'femea' | 'macho'
export type Situacao = 'na_fazenda' | 'vendida' | 'abatida' | 'morta' | 'desaparecida'
export type EstadoReprodutivo = 'vazia' | 'inseminada' | 'prenha'

export const NOME_SEXO: Record<Sexo, string> = { femea: 'Fêmea', macho: 'Macho' }
export const NOME_SITUACAO: Record<Situacao, string> = {
  na_fazenda: 'Na fazenda',
  vendida: 'Vendida',
  abatida: 'Abatida',
  morta: 'Morta',
  desaparecida: 'Desaparecida',
}
export const NOME_ESTADO: Record<EstadoReprodutivo, string> = {
  vazia: 'Vazia',
  inseminada: 'Inseminada',
  prenha: 'Prenha',
}

export interface Opcao {
  id: string
  nome: string
}

export interface Animal {
  id: string
  codigo: string
  marcacao: string | null
  nome: string | null
  sexo: Sexo
  /** Matriz (reprodução): fêmea ou macho. */
  matriz: boolean
  raca: Opcao | null
  proprietario: Opcao | null
  nascimento: string | null
  situacao: Situacao
  estado: EstadoReprodutivo | null
  leite: number | null
  maeId: string | null
  paiId: string | null
  /** Pai por inseminação (sêmen), quando não é um touro da fazenda. */
  paiSemen: { id: string; codigo: string; touro: string } | null
}

const CAMPOS =
  'id, code, marking_number, name, sex, is_matrix, birth_date, status, repro_status, milk_avg_l, mother_id, father_id, father_semen_id, breeds(id, name), owners(id, name), semen(id, code, bull_name)'

type Linha = {
  id: string
  code: string
  marking_number: string | null
  name: string | null
  sex: string
  is_matrix: boolean
  birth_date: string | null
  status: string
  repro_status: string | null
  milk_avg_l: number | null
  mother_id: string | null
  father_id: string | null
  breeds: { id: string; name: string } | null
  owners: { id: string; name: string } | null
  semen: { id: string; code: string; bull_name: string } | null
}

function paraAnimal(l: Linha): Animal {
  return {
    id: l.id,
    codigo: l.code,
    marcacao: l.marking_number,
    nome: l.name,
    sexo: l.sex as Sexo,
    matriz: l.is_matrix,
    raca: l.breeds ? { id: l.breeds.id, nome: l.breeds.name } : null,
    proprietario: l.owners ? { id: l.owners.id, nome: l.owners.name } : null,
    nascimento: l.birth_date,
    situacao: l.status as Situacao,
    estado: l.repro_status as EstadoReprodutivo | null,
    leite: l.milk_avg_l === null ? null : Number(l.milk_avg_l),
    maeId: l.mother_id,
    paiId: l.father_id,
    paiSemen: l.semen ? { id: l.semen.id, codigo: l.semen.code, touro: l.semen.bull_name } : null,
  }
}

/** Todos os animais da fazenda (o rebanho cabe inteiro na memória). */
export async function listarAnimais(fazendaId: string): Promise<Animal[]> {
  const { data, error } = await supabase
    .from('animals')
    .select(CAMPOS)
    .eq('farm_id', fazendaId)
    .is('deleted_at', null)
    .order('code')
  if (error) throw error
  return (data as unknown as Linha[]).map(paraAnimal)
}

export async function obterAnimal(id: string): Promise<Animal | null> {
  const { data, error } = await supabase
    .from('animals')
    .select(CAMPOS)
    .eq('id', id)
    .is('deleted_at', null)
    .maybeSingle()
  if (error) throw error
  return data ? paraAnimal(data as unknown as Linha) : null
}

export async function listarRacas(): Promise<Opcao[]> {
  const { data, error } = await supabase
    .from('breeds')
    .select('id, name')
    .eq('active', true)
    .order('sort_order')
  if (error) throw error
  return data.map((r) => ({ id: r.id, nome: r.name }))
}

export async function listarProprietarios(incluirInativos = false) {
  let consulta = supabase.from('owners').select('id, name, active').order('sort_order').order('name')
  if (!incluirInativos) consulta = consulta.eq('active', true)
  const { data, error } = await consulta
  if (error) throw error
  return data.map((p) => ({ id: p.id, nome: p.name, ativo: p.active }))
}

export interface DadosAnimal {
  marcacao: string
  nome: string
  sexo: Sexo
  /** Matriz (reprodução): fêmea ou macho. */
  matriz: boolean
  racaId: string
  proprietarioId: string
  nascimento: string
  maeId: string
  paiId: string
  paiSemenId: string
  leite: string
}

function paraBanco(d: DadosAnimal) {
  const vazio = (v: string) => (v.trim() === '' ? null : v.trim())
  return {
    marking_number: vazio(d.marcacao),
    name: vazio(d.nome),
    sex: d.sexo,
    is_matrix: d.matriz,
    breed_id: vazio(d.racaId),
    owner_id: vazio(d.proprietarioId),
    birth_date: vazio(d.nascimento),
    mother_id: vazio(d.maeId),
    father_id: vazio(d.paiId),
    father_semen_id: vazio(d.paiSemenId),
    milk_avg_l: d.sexo === 'femea' && d.leite.trim() !== '' ? Number(d.leite.replace(',', '.')) : null,
  }
}

function traduzirErro(erro: { code?: string; message?: string }): Error {
  const msg = erro.message ?? ''
  if (erro.code === '23505' && /marcacao/.test(msg))
    return new Error('Já existe um animal com este número de marcação nesta fazenda.')
  if (/mãe|pai|sêmen/i.test(msg)) return new Error(msg)
  if (erro.code === '42501') return new Error('Você não tem permissão para alterar animais.')
  if (/birth_date/.test(msg)) return new Error('A data de nascimento não pode ser no futuro.')
  return new Error('Não foi possível salvar o animal. Tente de novo.')
}

/** Cadastra e devolve o id. Gera o Código do Animal; se repetir, tenta outro. */
export async function cadastrarAnimal(fazendaId: string, dados: DadosAnimal): Promise<string> {
  const id = crypto.randomUUID()
  for (let tentativa = 0; tentativa < 5; tentativa++) {
    const { error } = await supabase
      .from('animals')
      .insert({ id, farm_id: fazendaId, code: gerarCodigo(), ...paraBanco(dados) })
    if (!error) return id
    const codigoRepetido = error.code === '23505' && /animals_code_key/.test(error.message)
    if (!codigoRepetido) throw traduzirErro(error)
  }
  throw new Error('Não foi possível gerar um código novo. Tente de novo.')
}

export async function editarAnimal(id: string, dados: DadosAnimal) {
  const { error } = await supabase.from('animals').update(paraBanco(dados)).eq('id', id)
  if (error) throw traduzirErro(error)
}

/** "3 anos e 2 meses", "5 meses", "12 dias". */
export function idade(nascimento: string | null, hoje = new Date()): string | null {
  if (!nascimento) return null
  const [a, m, d] = nascimento.split('-').map(Number)
  let meses = (hoje.getFullYear() - a) * 12 + (hoje.getMonth() + 1 - m)
  if (hoje.getDate() < d) meses--
  if (meses < 1) {
    const dias = Math.max(0, Math.floor((hoje.getTime() - new Date(a, m - 1, d).getTime()) / 86400000))
    if (dias === 0) return 'recém-nascido'
    return dias === 1 ? '1 dia' : `${dias} dias`
  }
  const anos = Math.floor(meses / 12)
  const resto = meses % 12
  const txtAnos = anos === 1 ? '1 ano' : `${anos} anos`
  const txtMeses = resto === 1 ? '1 mês' : `${resto} meses`
  if (anos === 0) return txtMeses
  return resto === 0 ? txtAnos : `${txtAnos} e ${txtMeses}`
}

/** "10/03/2019" */
export function dataBR(iso: string | null): string {
  if (!iso) return '—'
  const [a, m, d] = iso.split('-')
  return `${d}/${m}/${a}`
}

/** Nome para exibir: apelido, senão marcação, senão nada. */
export function rotuloAnimal(a: Pick<Animal, 'nome' | 'marcacao'>): string {
  return a.nome ?? (a.marcacao ? `Nº ${a.marcacao}` : 'Sem nome')
}
