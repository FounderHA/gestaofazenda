import {
  CalendarDays,
  ChartColumn,
  ChartLine,
  CircleX,
  Syringe,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Droplets,
  Hourglass,
  ListTodo,
  Milk,
  Package,
  TriangleAlert,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import { CalendarioAgenda } from '@/components/reproducao/CalendarioAgenda'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { CartaoItem } from '@/pages/estoque/Estoque'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Painel, SubPainel } from '@/components/ui/painel'
import { HeartPulse } from 'lucide-react'
import { ABERTAS, listarAtividades, ordenar, textoPrazo, type Atividade } from '@/lib/atividades'
import { alerta, listarItens, type Item } from '@/lib/estoque'
import {
  estimativa,
  historicoPeriodo,
  listarProducao,
  litrosBR,
  obterDiasOrdenha,
  obterMontante,
  periodoPadrao,
  producaoPorDia,
  type DiaLeite,
  type Lancamento,
} from '@/lib/leite'
import { faltasPorAtividade, listarMateriaisPendentes, type MaterialPendente } from '@/lib/materiais'
import { diasAte, proximosPartos, type PartoPrevisto } from '@/lib/eventos'
import { hojeISO, listarAgenda, type ItemCalendario } from '@/lib/lotes'
import { dataBR, listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/*
 * Dashboard (especificação §5). No PC: fileira de números no topo e, embaixo,
 * duas colunas (a da esquerda mais larga). No celular, um bloco embaixo do
 * outro. Conteúdo: leite, estados reprodutivos,
 * atividades pendentes (e aguardando confirmação, para Admin), estoque em
 * alerta, leite estimado × montante e partos previstos em 30 dias.
 * Recarrega ao voltar para o app.
 */

const ESTADOS_REPRODUTIVOS = [
  {
    chave: 'prenha',
    ver: 'prenhas',
    rotulo: 'Prenhas',
    icone: CabecaBoi,
    cor: 'border-sucesso/70 from-sucesso/25 to-sucesso/5 hover:from-sucesso/35',
    texto: 'text-sucesso',
  },
  {
    chave: 'inseminada',
    ver: 'inseminadas',
    rotulo: 'Inseminadas',
    icone: Syringe,
    cor: 'border-atencao/70 from-atencao/25 to-atencao/5 hover:from-atencao/35',
    texto: 'text-atencao',
  },
  {
    chave: 'vazia',
    ver: 'vazias',
    rotulo: 'Vazias',
    icone: CircleX,
    cor: 'border-alerta/70 from-alerta/25 to-alerta/5 hover:from-alerta/35',
    texto: 'text-alerta',
  },
] as const

interface Dados {
  animais: Animal[]
  partos: PartoPrevisto[]
  atividades: Atividade[]
  estoque: Item[]
  materiais: MaterialPendente[]
  agenda: ItemCalendario[]
  diasOrdenha: number[]
  montante: number
  producao: Lancamento[]
}

function valor<T>(x: PromiseSettledResult<T>, padrao: T): T {
  return x.status === 'fulfilled' ? x.value : padrao
}

export function Dashboard() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const tanque = sessao.fazendaAtiva!.tanque
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const [dados, setDados] = useState<Dados | null>(null)
  const [falhou, setFalhou] = useState(false)
  const [agora] = useState(() => new Date())

  const carregar = useCallback(async () => {
    const [animais, partos, atividades, itens, dias, montante, materiais, agenda, producao] =
      await Promise.allSettled([
        listarAnimais(fazendaId),
        proximosPartos(fazendaId, 30),
        listarAtividades(fazendaId),
        listarItens(fazendaId),
        obterDiasOrdenha(fazendaId),
        tanque ? obterMontante(fazendaId) : Promise.resolve(0),
        listarMateriaisPendentes(fazendaId),
        listarAgenda(fazendaId),
        listarProducao(fazendaId, periodoPadrao()),
      ])
    const todos = [animais, partos, atividades, itens, dias, montante, materiais, agenda, producao]
    return {
      falhou: todos.some((x) => x.status === 'rejected'),
      dados: {
        animais: valor(animais, []),
        partos: valor(partos, []),
        atividades: ordenar(valor(atividades, []).filter((a) => ABERTAS.includes(a.status))),
        estoque: valor(itens, []).filter((i) => alerta(i) !== null),
        diasOrdenha: valor(dias, [0, 1, 2, 3, 4, 5, 6]),
        montante: valor(montante, 0),
        materiais: valor(materiais, []),
        agenda: valor(agenda, []),
        producao: valor(producao, []),
      },
    }
  }, [fazendaId, tanque])

  useEffect(() => {
    let ativo = true
    const atualizar = () =>
      carregar().then((r) => {
        if (!ativo) return
        setDados(r.dados)
        setFalhou(r.falhou)
      })
    atualizar()
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') atualizar()
    }
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      ativo = false
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [carregar])

  const carregando = dados === null
  const animais = dados?.animais ?? []
  const partos = dados?.partos ?? []
  const estoque = dados?.estoque ?? []
  const materiais = dados?.materiais ?? []
  const faltas = faltasPorAtividade(materiais)
  const ativos = animais.filter((a) => a.situacao === 'na_fazenda')
  const porEstado = (estado: string) => ativos.filter((a) => a.estado === estado).length
  const abertas = dados?.atividades ?? []
  // Admin vê as que aguardam confirmação numa seção própria, acima.
  const aguardando = ehAdmin ? abertas.filter((a) => a.status === 'aguardando') : []
  const pendentes = ehAdmin ? abertas.filter((a) => a.status !== 'aguardando') : abertas
  const numero = (n: number) => (carregando ? '—' : n)
  const agenda = dados?.agenda ?? []
  const hoje = hojeISO()
  const paraHoje = agenda.filter((i) => i.data === hoje && !i.feitoEm).length
  const atrasadas = abertas.filter((a) => a.prazo && textoPrazo(a.prazo).atrasada).length
  const femeas = ativos.filter((a) => a.sexo === 'femea').length
  const diasOrdenha = dados?.diasOrdenha ?? []
  const ordenhaHoje = diasOrdenha.includes(agora.getDay())
  const estimadoHoje = Math.round(estimativa(animais, diasOrdenha))
  const leiteHoje = useMemo(() => producaoPorDia(dados?.producao ?? []).get(hojeISO()) ?? 0, [dados])
  const historico = useMemo(
    () => (dados ? historicoPeriodo(dados.producao, dados.animais, dados.diasOrdenha, periodoPadrao()) : []),
    [dados],
  )
  const prenhas = porEstado('prenha')
  const inseminadas = porEstado('inseminada')
  const vazias = porEstado('vazia')
  const matrizes = prenhas + inseminadas + vazias
  const taxaPrenhez = matrizes ? Math.round((prenhas / matrizes) * 100) : 0
  const dataExtenso = agora.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-3">
          <span className="bg-sucesso-suave text-sucesso border-sucesso/30 flex size-10 shrink-0 items-center justify-center rounded-xl border">
            <ChartLine className="size-5" aria-hidden />
          </span>
          <h1 className="text-3xl font-bold tracking-tight">Visão geral</h1>
        </div>
        <p className="text-muted-foreground text-sm font-medium first-letter:uppercase md:text-base">
          {dataExtenso}
        </p>
      </div>

      {falhou && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Parte das informações não carregou. Confira a internet e abra o app de novo.
        </p>
      )}

      {/* Números principais. Sem tanque de leite, não mostra o montante. */}
      <div
        className={cn(
          'mt-6 grid grid-cols-2 gap-3 md:gap-4',
          'max-lg:[&>*:last-child:nth-child(odd)]:col-span-2',
          tanque ? 'lg:grid-cols-5' : 'lg:grid-cols-4',
        )}
      >
        <Kpi
          rotulo="Leite hoje"
          valor={numero(Math.round(leiteHoje))}
          unidade="L"
          icone={Milk}
          tom="info"
          para="/leite"
          detalhe={ordenhaHoje ? `Estimado: ${litrosBR(estimadoHoje)}` : 'Sem ordenha hoje'}
        />
        {tanque && (
          <Kpi
            rotulo="Leite no tanque"
            valor={numero(Math.round(dados?.montante ?? 0))}
            unidade="L"
            icone={Droplets}
            tom="info"
            para="/leite"
            detalhe="Montante atual"
          />
        )}
        <Kpi
          rotulo="Rebanho"
          valor={numero(ativos.length)}
          unidade={ativos.length === 1 ? 'animal' : 'animais'}
          icone={CabecaBoi}
          tom="sucesso"
          para="/rebanho"
          detalhe={`${femeas} ${femeas === 1 ? 'fêmea' : 'fêmeas'} · ${ativos.length - femeas} ${
            ativos.length - femeas === 1 ? 'macho' : 'machos'
          }`}
        />
        <Kpi
          rotulo="Atividades abertas"
          valor={numero(abertas.length)}
          icone={ClipboardList}
          tom={atrasadas > 0 ? 'alerta' : 'neutro'}
          para="/atividades"
          detalhe={
            atrasadas > 0
              ? `${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}`
              : aguardando.length > 0
                ? `${aguardando.length} aguardando confirmação`
                : 'Nenhuma atrasada'
          }
          destaque={atrasadas > 0}
        />
        <Kpi
          rotulo="Estoque em alerta"
          valor={numero(estoque.length)}
          unidade={estoque.length === 1 ? 'item' : 'itens'}
          icone={TriangleAlert}
          tom={estoque.length > 0 ? 'atencao' : 'neutro'}
          para="/estoque?ver=alertas"
          detalhe={estoque.length > 0 ? 'Abaixo do mínimo ou negativo' : 'Tudo em ordem'}
        />
      </div>

      {/* Grade: no PC, coluna larga (2/3) à esquerda e estreita (1/3) à direita. */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Painel
          className="mt-0 lg:col-span-2"
          icone={ChartColumn}
          tom="info"
          titulo="Produção de leite (30 dias)"
          linkPara="/leite"
          linkRotulo="Ver leite"
        >
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : (
            <MiniGrafico dias={historico} />
          )}
        </Painel>

        <Painel
          className="mt-0"
          icone={HeartPulse}
          tom="sucesso"
          titulo="Reprodução"
          linkPara="/rebanho"
          linkRotulo="Ver rebanho"
        >
          <div className="grid grid-cols-3 gap-2">
            {ESTADOS_REPRODUTIVOS.map(({ chave, ver, rotulo, icone: Icone, cor, texto }) => (
              <Link
                key={chave}
                to={`/rebanho?ver=${ver}`}
                className={cn(
                  'flex flex-col items-center rounded-2xl border-2 bg-gradient-to-b px-1 py-3 shadow-sm transition-colors',
                  cor,
                )}
              >
                <Icone className={cn('size-6', texto)} aria-hidden />
                <span className={cn('mt-1 text-3xl font-bold tabular-nums', texto)}>
                  {numero(porEstado(chave))}
                </span>
                <span className="mt-0.5 text-sm font-medium">{rotulo}</span>
              </Link>
            ))}
          </div>
          {/* Proporção das matrizes em cada estado. */}
          <div className="mt-4">
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">Taxa de prenhez</span>
              <span className="text-sucesso text-xl font-bold tabular-nums">
                {carregando ? '—' : `${taxaPrenhez}%`}
              </span>
            </div>
            <div
              className="bg-muted mt-2 flex h-3 overflow-hidden rounded-full"
              role="img"
              aria-label={`${prenhas} prenhas, ${inseminadas} inseminadas, ${vazias} vazias`}
            >
              {matrizes > 0 && (
                <>
                  <span className="bg-sucesso" style={{ width: `${(prenhas / matrizes) * 100}%` }} />
                  <span className="bg-atencao" style={{ width: `${(inseminadas / matrizes) * 100}%` }} />
                  <span className="bg-alerta" style={{ width: `${(vazias / matrizes) * 100}%` }} />
                </>
              )}
            </div>
            <p className="text-muted-foreground mt-1.5 text-xs">
              Prenhas entre as {matrizes} {matrizes === 1 ? 'fêmea acompanhada' : 'fêmeas acompanhadas'}.
            </p>
          </div>
        </Painel>

        {/* Agenda: passos dos lotes de IATF no calendário do mês. */}
        <Painel
          className="mt-0 lg:col-span-2"
          titulo="Agenda"
          icone={CalendarDays}
          tom="sucesso"
          total={carregando ? undefined : paraHoje}
          linkPara="/reproducao"
          linkRotulo="Ver lotes"
        >
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : (
            <CalendarioAgenda itens={agenda} />
          )}
        </Painel>

        <Painel
          className="mt-0"
          titulo="Próximos partos"
          icone={CalendarDays}
          tom="sucesso"
          total={carregando ? undefined : partos.length}
        >
          <p className="text-muted-foreground -mt-1 mb-3 text-xs">Previstos para os próximos 30 dias.</p>
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : partos.length === 0 ? (
            <EstadoVazio icone={CabecaBoi} texto="Nenhum parto previsto." />
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:max-lg:grid-cols-2">
              {partos.slice(0, 6).map((p) => {
                const animal = animais.find((a) => a.id === p.animalId)
                if (!animal) return null
                const dias = diasAte(p.previsao)
                return (
                  <li key={p.animalId}>
                    <p
                      className={cn(
                        'mb-1 text-xs font-medium',
                        dias < 0 ? 'text-alerta' : 'text-muted-foreground',
                      )}
                    >
                      {dataBR(p.previsao)} ·{' '}
                      {dias < 0
                        ? `atrasado ${-dias} ${dias === -1 ? 'dia' : 'dias'}`
                        : dias === 0
                          ? 'hoje'
                          : dias === 1
                            ? 'amanhã'
                            : `em ${dias} dias`}
                    </p>
                    <CartaoAnimal animal={animal} />
                  </li>
                )
              })}
            </ul>
          )}
        </Painel>

        {/* Atividades: as que aguardam confirmação (Admin) e as pendentes. */}
        <Painel
          className="mt-0 lg:col-span-2"
          titulo="Atividades"
          icone={ClipboardList}
          tom="info"
          total={carregando ? undefined : aguardando.length + pendentes.length}
          linkPara="/atividades"
        >
          {aguardando.length > 0 && (
            <SubPainel
              titulo="Aguardando sua confirmação"
              icone={ClipboardCheck}
              total={aguardando.length}
              linkPara="/atividades?ver=aguardando"
            >
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {aguardando.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <CartaoAtividade atividade={a} materiaisFaltando={faltas.get(a.id)} />
                  </li>
                ))}
              </ul>
            </SubPainel>
          )}
          <SubPainel titulo="Pendentes" icone={ListTodo} total={carregando ? undefined : pendentes.length}>
            {carregando ? (
              <EstadoVazio icone={Hourglass} texto="Carregando…" />
            ) : pendentes.length === 0 ? (
              <EstadoVazio icone={CircleCheck} texto="Nenhuma atividade pendente." />
            ) : (
              <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
                {pendentes.slice(0, 4).map((a) => (
                  <li key={a.id}>
                    <CartaoAtividade atividade={a} materiaisFaltando={faltas.get(a.id)} />
                  </li>
                ))}
              </ul>
            )}
          </SubPainel>
        </Painel>

        <Painel
          className="mt-0"
          titulo="Estoque em alerta"
          icone={TriangleAlert}
          tom="alerta"
          total={carregando ? undefined : estoque.length}
          linkPara="/estoque?ver=alertas"
        >
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : estoque.length === 0 ? (
            <EstadoVazio icone={Package} texto="Nenhum item abaixo do mínimo ou negativo." />
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:max-lg:grid-cols-2">
              {estoque.slice(0, 4).map((i) => (
                <li key={i.id}>
                  <CartaoItem item={i} />
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>
    </div>
  )
}

const TONS_KPI = {
  neutro: { icone: 'bg-muted text-foreground', borda: '' },
  info: { icone: 'bg-info text-white shadow-info/40', borda: 'border-info/30' },
  sucesso: { icone: 'bg-sucesso text-white shadow-sucesso/40', borda: 'border-sucesso/30' },
  atencao: { icone: 'bg-atencao text-white shadow-atencao/40', borda: 'border-atencao/40' },
  alerta: { icone: 'bg-alerta text-white shadow-alerta/40', borda: 'border-alerta/40' },
} as const

/** Número do topo: ícone, rótulo, valor grande e uma linha de detalhe. */
function Kpi({
  rotulo,
  valor,
  unidade,
  icone: Icone,
  tom,
  para,
  detalhe,
  destaque = false,
}: {
  rotulo: string
  valor: number | string
  unidade?: string
  icone: LucideIcon | typeof CabecaBoi
  tom: keyof typeof TONS_KPI
  para: string
  detalhe: ReactNode
  destaque?: boolean
}) {
  const cores = TONS_KPI[tom]
  return (
    <Link
      to={para}
      className={cn(
        'bg-card hover:border-foreground/30 flex flex-col rounded-2xl border p-4 shadow-sm transition-colors',
        cores.borda,
      )}
    >
      <span className="flex items-center gap-2.5">
        <span
          className={cn(
            'inline-flex size-9 shrink-0 items-center justify-center rounded-lg shadow-sm',
            cores.icone,
          )}
        >
          <Icone className="size-5" aria-hidden />
        </span>
        <span className="text-muted-foreground text-sm leading-tight font-medium">{rotulo}</span>
      </span>
      <span className="mt-3 flex items-baseline gap-1">
        <span className="text-3xl font-bold tracking-tight tabular-nums md:text-4xl">{valor}</span>
        {unidade && <span className="text-muted-foreground text-base font-semibold">{unidade}</span>}
      </span>
      <span className={cn('mt-1 text-xs font-medium', destaque ? 'text-alerta' : 'text-muted-foreground')}>
        {detalhe}
      </span>
    </Link>
  )
}

/** Gráfico compacto da produção diária (barras) com a estimativa tracejada. */
function MiniGrafico({ dias }: { dias: DiaLeite[] }) {
  const maior = Math.max(1, ...dias.map((d) => Math.max(d.litros, d.estimado)))
  const lancados = dias.filter((d) => d.litros > 0)
  const total = lancados.reduce((t, d) => t + d.litros, 0)
  const media = lancados.length ? total / lancados.length : 0
  const melhor = lancados.reduce<DiaLeite | null>((m, d) => (!m || d.litros > m.litros ? d : m), null)
  const rotulo = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7)
  return (
    <div>
      <dl className="grid grid-cols-3 gap-2">
        <Resumo rotulo="Total" valor={litrosBR(Math.round(total))} />
        <Resumo rotulo="Média por dia" valor={litrosBR(Math.round(media * 10) / 10)} />
        <Resumo
          rotulo="Melhor dia"
          valor={melhor ? `${litrosBR(melhor.litros)}` : '—'}
          extra={melhor ? rotulo(melhor.iso) : undefined}
        />
      </dl>
      <div
        className="mt-4 flex h-40 items-end gap-px md:h-48 md:gap-1"
        role="img"
        aria-label={`Produção dos últimos ${dias.length} dias: total ${litrosBR(Math.round(total))}`}
      >
        {dias.map((d) => (
          <div
            key={d.iso}
            className="relative h-full min-w-0 flex-1"
            title={`${rotulo(d.iso)}: ${litrosBR(d.litros)}`}
          >
            {d.estimado > 0 && (
              <span
                className="border-foreground/40 absolute inset-x-0 border-t border-dashed"
                style={{ bottom: `${(d.estimado / maior) * 100}%` }}
              />
            )}
            <span
              className={cn('absolute inset-x-0 bottom-0 rounded-t-sm', d.litros ? 'bg-info' : 'bg-muted')}
              style={{ height: d.litros ? `${Math.max(2, (d.litros / maior) * 100)}%` : '2px' }}
            />
          </div>
        ))}
      </div>
      <div className="text-muted-foreground mt-1 flex justify-between text-xs tabular-nums">
        <span>{dias[0] && rotulo(dias[0].iso)}</span>
        <span>Hoje</span>
      </div>
      <p className="text-muted-foreground mt-2 flex items-center gap-3 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <span className="bg-info size-2.5 rounded-sm" aria-hidden /> Produção lançada
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="border-foreground/50 w-3 border-t border-dashed" aria-hidden /> Estimativa
        </span>
      </p>
    </div>
  )
}

function Resumo({ rotulo, valor, extra }: { rotulo: string; valor: string; extra?: string }) {
  return (
    <div className="bg-card rounded-xl border px-3 py-2">
      <dt className="text-muted-foreground text-xs">{rotulo}</dt>
      <dd className="font-bold tabular-nums">
        {valor}
        {extra && (
          <span className="text-muted-foreground block text-xs font-normal sm:ml-1 sm:inline">{extra}</span>
        )}
      </dd>
    </div>
  )
}
