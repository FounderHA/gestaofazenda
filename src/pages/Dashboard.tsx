import {
  CalendarDays,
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
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import { CalendarioAgenda } from '@/components/reproducao/CalendarioAgenda'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { CartaoItem } from '@/pages/estoque/Estoque'
import { CartaoNumero } from '@/components/ui/cartao-numero'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Painel, SubPainel } from '@/components/ui/painel'
import { HeartPulse } from 'lucide-react'
import { ABERTAS, listarAtividades, ordenar, type Atividade } from '@/lib/atividades'
import { alerta, listarItens, type Item } from '@/lib/estoque'
import { estimativa, obterDiasOrdenha, obterMontante } from '@/lib/leite'
import { faltasPorAtividade, listarMateriaisPendentes, type MaterialPendente } from '@/lib/materiais'
import { diasAte, proximosPartos, type PartoPrevisto } from '@/lib/eventos'
import { hojeISO, listarAgenda, type ItemCalendario } from '@/lib/lotes'
import { dataBR, listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/*
 * Dashboard (especificação §5): leite, estados reprodutivos,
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

  const carregar = useCallback(async () => {
    const [animais, partos, atividades, itens, dias, montante, materiais, agenda] = await Promise.allSettled([
      listarAnimais(fazendaId),
      proximosPartos(fazendaId, 30),
      listarAtividades(fazendaId),
      listarItens(fazendaId),
      obterDiasOrdenha(fazendaId),
      tanque ? obterMontante(fazendaId) : Promise.resolve(0),
      listarMateriaisPendentes(fazendaId),
      listarAgenda(fazendaId),
    ])
    const todos = [animais, partos, atividades, itens, dias, montante, materiais, agenda]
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

  return (
    <div>
      <div className="flex items-center gap-3">
        <span className="bg-sucesso-suave text-sucesso border-sucesso/30 flex size-10 shrink-0 items-center justify-center rounded-xl border">
          <ChartLine className="size-5" aria-hidden />
        </span>
        <h1 className="text-3xl font-bold tracking-tight">Visão geral</h1>
      </div>
      <p className="text-muted-foreground mt-2">Resumo da produção e reprodução da fazenda.</p>

      {falhou && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Parte das informações não carregou. Confira a internet e abra o app de novo.
        </p>
      )}

      {/* Números principais. Sem tanque de leite, só o estimado do dia. */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4">
        <div className={cn(!tanque && 'col-span-2')}>
          <CartaoNumero
            rotulo="Leite estimado hoje"
            unidade="L"
            valor={numero(Math.round(estimativa(animais, dados?.diasOrdenha ?? [])))}
            icone={Milk}
            tom="info"
            para="/leite"
          />
        </div>
        {tanque && (
          <CartaoNumero
            rotulo="Leite no tanque"
            unidade="L"
            valor={numero(Math.round(dados?.montante ?? 0))}
            icone={Droplets}
            tom="info"
            para="/leite"
          />
        )}
      </div>

      {/* Agenda: passos dos lotes de IATF no calendário do mês. */}
      <Painel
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

      {/* Reprodução: situação das fêmeas e, embaixo, partos previstos (depois: desmame etc.). */}
      <Painel
        icone={HeartPulse}
        tom="sucesso"
        titulo="Reprodução"
        linkPara="/rebanho"
        linkRotulo="Ver rebanho"
      >
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {ESTADOS_REPRODUTIVOS.map(({ chave, ver, rotulo, icone: Icone, cor, texto }) => (
            <Link
              key={chave}
              to={`/rebanho?ver=${ver}`}
              className={cn(
                'flex flex-col items-center rounded-2xl border-2 bg-gradient-to-b px-2 py-3 shadow-sm transition-colors',
                cor,
              )}
            >
              <Icone className={cn('size-6', texto)} aria-hidden />
              <span className={cn('mt-1 text-4xl font-bold tabular-nums', texto)}>
                {numero(porEstado(chave))}
              </span>
              <span className="mt-1 text-sm font-medium">{rotulo}</span>
            </Link>
          ))}
        </div>

        <SubPainel
          titulo="Próximos partos (30 dias)"
          icone={CalendarDays}
          total={carregando ? undefined : partos.length}
        >
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : partos.length === 0 ? (
            <EstadoVazio icone={CabecaBoi} texto="Nenhum parto previsto." />
          ) : (
            <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {partos.map((p) => {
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
        </SubPainel>
      </Painel>

      {/* Atividades: as que aguardam confirmação (Admin) e as pendentes. */}
      <Painel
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
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {estoque.slice(0, 4).map((i) => (
              <li key={i.id}>
                <CartaoItem item={i} />
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </div>
  )
}
