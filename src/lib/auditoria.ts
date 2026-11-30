import { formatarCodigo } from '@/lib/codigo-animal'
import { listarSemen } from '@/lib/eventos'
import {
  dataBR,
  listarProprietarios,
  listarRacas,
  NOME_ESTADO,
  NOME_SEXO,
  NOME_SITUACAO,
  type Animal,
  type EstadoReprodutivo,
  type Sexo,
  type Situacao,
} from '@/lib/rebanho'
import { supabase } from '@/lib/supabase'

/*
 * Histórico de alterações do animal, a partir do audit_log (ADR 0005).
 * O RLS só deixa Admin (da fazenda) e Master lerem o log.
 */

export interface Mudanca {
  campo: string
  antes: string
  depois: string
}

export interface Alteracao {
  id: number
  quando: string
  tipo: 'cadastro' | 'alteracao'
  autor: string | null
  mudancas: Mudanca[]
}

const CAMPOS: Record<string, string> = {
  marking_number: 'Número de marcação',
  name: 'Nome',
  owner_id: 'Proprietário',
  breed_id: 'Raça',
  sex: 'Sexo',
  is_matrix: 'Matriz',
  birth_date: 'Nascimento',
  mother_id: 'Mãe',
  father_id: 'Pai',
  father_semen_id: 'Pai (sêmen)',
  milk_avg_l: 'Média de leite',
  status: 'Situação',
  repro_status: 'Estado reprodutivo',
  deleted_at: 'Removido',
}

type Json = Record<string, unknown> | null

export async function listarAlteracoes(
  animalId: string,
  fazendaId: string,
  rebanho: Animal[],
): Promise<Alteracao[]> {
  const { data, error } = await supabase
    .from('audit_log')
    .select('id, occurred_at, operation, user_id, old_data, new_data')
    .eq('table_name', 'animals')
    .eq('record_id', animalId)
    .order('occurred_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(100)
  if (error) throw error

  const [donos, racas, semens] = await Promise.all([
    listarProprietarios(true),
    listarRacas(),
    listarSemen(fazendaId).catch(() => []),
  ])
  const nomeDono = new Map(donos.map((d) => [d.id, d.nome]))
  const nomeRaca = new Map(racas.map((r) => [r.id, r.nome]))
  const nomeSemen = new Map(semens.map((s) => [s.id, `${s.codigo} — ${s.touro}`]))
  const nomeAnimal = new Map(
    rebanho.map((a) => [a.id, formatarCodigo(a.codigo) + (a.nome ? ` — ${a.nome}` : '')]),
  )

  const ids = [...new Set(data.map((d) => d.user_id).filter((v): v is string => Boolean(v)))]
  const autores = new Map<string, string>()
  if (ids.length) {
    const { data: perfis } = await supabase.from('profiles').select('id, full_name, email').in('id', ids)
    perfis?.forEach((p) => autores.set(p.id, p.full_name || p.email))
  }

  function valor(campo: string, v: unknown): string {
    if (v === null || v === undefined || v === '') return '—'
    const t = String(v)
    switch (campo) {
      case 'owner_id':
        return nomeDono.get(t) ?? 'removido'
      case 'breed_id':
        return nomeRaca.get(t) ?? 'removida'
      case 'mother_id':
      case 'father_id':
        return nomeAnimal.get(t) ?? 'outro animal'
      case 'father_semen_id':
        return nomeSemen.get(t) ?? 'sêmen'
      case 'sex':
        return NOME_SEXO[t as Sexo] ?? t
      case 'status':
        return NOME_SITUACAO[t as Situacao] ?? t
      case 'repro_status':
        return NOME_ESTADO[t as EstadoReprodutivo] ?? t
      case 'birth_date':
        return dataBR(t)
      case 'milk_avg_l':
        return `${Number(t).toLocaleString('pt-BR')} L/dia`
      case 'deleted_at':
        return 'sim'
      case 'is_matrix':
        return v ? 'sim' : 'não'
      default:
        return t
    }
  }

  return data.map((linha) => {
    const antes = linha.old_data as Json
    const depois = linha.new_data as Json
    const mudancas: Mudanca[] = []
    if (linha.operation === 'UPDATE' && antes && depois) {
      for (const campo of Object.keys(CAMPOS)) {
        if (JSON.stringify(antes[campo]) !== JSON.stringify(depois[campo])) {
          mudancas.push({
            campo: CAMPOS[campo],
            antes: valor(campo, antes[campo]),
            depois: valor(campo, depois[campo]),
          })
        }
      }
    }
    return {
      id: linha.id,
      quando: linha.occurred_at,
      tipo: linha.operation === 'INSERT' ? 'cadastro' : 'alteracao',
      autor: linha.user_id ? (autores.get(linha.user_id) ?? null) : null,
      mudancas,
    }
  })
}

/** "28/11/2026 às 14:05" no fuso de Brasília. */
export function dataHoraBR(iso: string): string {
  const d = new Date(iso)
  const data = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const hora = d.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${data} às ${hora}`
}
