import { useEffect, useMemo, useState } from 'react'
import { CircleCheck, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { listarAtividades, ordenar, type Atividade } from '@/lib/atividades'
import { faltasPorAtividade, listarMateriaisPendentes, type MaterialPendente } from '@/lib/materiais'
import { cn } from '@/lib/utils'

type Filtro = {
  chave: string
  rotulo: string
  aplicar: (a: Atividade, eu: string) => boolean
  soAdmin?: boolean
}

const FILTROS: Filtro[] = [
  {
    chave: 'abertas',
    rotulo: 'Abertas',
    aplicar: (a) => ['pendente', 'em_andamento', 'aguardando'].includes(a.status),
  },
  {
    chave: 'minhas',
    rotulo: 'Minhas',
    aplicar: (a, eu) =>
      a.responsavel?.id === eu && ['pendente', 'em_andamento', 'aguardando'].includes(a.status),
  },
  { chave: 'aguardando', rotulo: 'Aguardando', aplicar: (a) => a.status === 'aguardando' },
  { chave: 'concluidas', rotulo: 'Concluídas', aplicar: (a) => a.status === 'concluida', soAdmin: true },
  { chave: 'canceladas', rotulo: 'Canceladas', aplicar: (a) => a.status === 'cancelada', soAdmin: true },
]

export function Atividades() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const [lista, setLista] = useState<Atividade[] | null>(null)
  const [erro, setErro] = useState(false)
  const [faltas, setFaltas] = useState<Map<string, MaterialPendente[]>>(new Map())
  const [params, setParams] = useSearchParams()
  const filtrosVisiveis = FILTROS.filter((f) => !f.soAdmin || ehAdmin)
  const chave = params.get('ver') ?? 'abertas'
  const filtro = filtrosVisiveis.find((f) => f.chave === chave) ?? filtrosVisiveis[0]

  useEffect(() => {
    let ativo = true
    listarAtividades(fazendaId)
      .then((l) => ativo && setLista(l))
      .catch(() => ativo && setErro(true))
    // Selo "Falta material"; se não carregar, a lista aparece sem ele.
    listarMateriaisPendentes(fazendaId)
      .then((m) => ativo && setFaltas(faltasPorAtividade(m)))
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [fazendaId])

  const contagem = useMemo(
    () =>
      Object.fromEntries(
        filtrosVisiveis.map((f) => [
          f.chave,
          lista?.filter((a) => f.aplicar(a, sessao.perfil.id)).length ?? 0,
        ]),
      ),
    [lista, filtrosVisiveis, sessao.perfil.id],
  )
  const visiveis = useMemo(
    () => ordenar((lista ?? []).filter((a) => filtro.aplicar(a, sessao.perfil.id))),
    [lista, filtro, sessao.perfil.id],
  )

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Atividades</h1>
        <Link
          to="/atividades/nova"
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-medium [&_svg]:size-4"
        >
          <Plus aria-hidden />
          Nova atividade
        </Link>
      </div>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filtro das atividades">
        {filtrosVisiveis.map((f) => (
          <button
            key={f.chave}
            type="button"
            role="tab"
            aria-selected={filtro.chave === f.chave}
            onClick={() => setParams(f.chave === 'abertas' ? {} : { ver: f.chave }, { replace: true })}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
              filtro.chave === f.chave
                ? 'border-primary bg-primary text-primary-foreground'
                : 'hover:bg-muted',
            )}
          >
            {f.rotulo}
            <span
              className={cn(
                'rounded-full px-1.5 text-xs tabular-nums',
                filtro.chave === f.chave ? 'bg-primary-foreground/20' : 'bg-muted',
              )}
            >
              {contagem[f.chave]}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            Não foi possível carregar as atividades.
          </p>
        )}
        {!erro && lista === null && <p className="text-muted-foreground text-sm">Carregando…</p>}
        {lista !== null && visiveis.length === 0 && (
          <EstadoVazio icone={CircleCheck} texto="Nenhuma atividade aqui." />
        )}
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {visiveis.map((a) => (
            <li key={a.id}>
              <CartaoAtividade atividade={a} materiaisFaltando={faltas.get(a.id)} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
