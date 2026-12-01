import {
  Baby,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Droplets,
  Hourglass,
  Milk,
  Package,
  PackageX,
  TriangleAlert,
} from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { CartaoItem } from '@/pages/estoque/Estoque'
import { CartaoNumero } from '@/components/ui/cartao-numero'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Painel } from '@/components/ui/painel'
import { Secao } from '@/components/ui/secao'
import { ABERTAS, listarAtividades, ordenar, type Atividade } from '@/lib/atividades'
import { alerta, listarItens, type Item } from '@/lib/estoque'
import { estimativa, obterDiasOrdenha, obterMontante } from '@/lib/leite'
import {
  faltasPorAtividade,
  itensEmFalta,
  listarMateriaisPendentes,
  textoQuantidade,
  type MaterialPendente,
} from '@/lib/materiais'
import { diasAte, proximosPartos, type PartoPrevisto } from '@/lib/eventos'
import { dataBR, listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/*
 * Dashboard (especificação §5): animais ativos, estados reprodutivos,
 * atividades pendentes (e aguardando confirmação, para Admin), estoque em
 * alerta, leite estimado × montante e partos previstos em 30 dias.
 * Recarrega ao voltar para o app.
 */

const ESTADOS_REPRODUTIVOS = [
  { chave: 'prenha', ver: 'prenhas', rotulo: 'Prenhas', borda: 'border-sucesso', texto: 'text-sucesso' },
  {
    chave: 'inseminada',
    ver: 'inseminadas',
    rotulo: 'Inseminadas',
    borda: 'border-atencao',
    texto: 'text-atencao',
  },
  { chave: 'vazia', ver: 'vazias', rotulo: 'Vazias', borda: 'border-alerta', texto: 'text-alerta' },
] as const

interface Dados {
  animais: Animal[]
  partos: PartoPrevisto[]
  atividades: Atividade[]
  estoque: Item[]
  materiais: MaterialPendente[]
  diasOrdenha: number[]
  montante: number
}

/** Cartões dentro de um painel: fundo um pouco mais escuro que o painel. */
const DENTRO = 'bg-background/50'

function valor<T>(x: PromiseSettledResult<T>, padrao: T): T {
  return x.status === 'fulfilled' ? x.value : padrao
}

export function Dashboard() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const [dados, setDados] = useState<Dados | null>(null)
  const [falhou, setFalhou] = useState(false)

  const carregar = useCallback(async () => {
    const [animais, partos, atividades, itens, dias, montante, materiais] = await Promise.allSettled([
      listarAnimais(fazendaId),
      proximosPartos(fazendaId, 30),
      listarAtividades(fazendaId),
      listarItens(fazendaId),
      obterDiasOrdenha(fazendaId),
      obterMontante(fazendaId),
      listarMateriaisPendentes(fazendaId),
    ])
    const todos = [animais, partos, atividades, itens, dias, montante, materiais]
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
      },
    }
  }, [fazendaId])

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
  const emFalta = itensEmFalta(materiais)
  const faltas = faltasPorAtividade(materiais)
  const ativos = animais.filter((a) => a.situacao === 'na_fazenda')
  const porEstado = (estado: string) => ativos.filter((a) => a.estado === estado).length
  const abertas = dados?.atividades ?? []
  // Admin vê as que aguardam confirmação numa seção própria, acima.
  const aguardando = ehAdmin ? abertas.filter((a) => a.status === 'aguardando') : []
  const pendentes = ehAdmin ? abertas.filter((a) => a.status !== 'aguardando') : abertas
  const numero = (n: number) => (carregando ? '—' : n)

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Visão geral</h1>

      {falhou && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Parte das informações não carregou. Confira a internet e abra o app de novo.
        </p>
      )}

      {/* Números principais */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <CartaoNumero
          rotulo="Animais ativos"
          valor={numero(ativos.length)}
          icone={CabecaBoi}
          para="/rebanho"
        />
        <CartaoNumero
          rotulo="Leite estimado hoje (L)"
          valor={numero(Math.round(estimativa(animais, dados?.diasOrdenha ?? [])))}
          icone={Milk}
          para="/leite"
        />
        <div className="col-span-2 md:col-span-1">
          <CartaoNumero
            rotulo="Leite no tanque (L)"
            valor={numero(Math.round(dados?.montante ?? 0))}
            icone={Droplets}
            para="/leite"
          />
        </div>
      </div>

      {/* Estados reprodutivos (fêmeas ativas) */}
      <Secao titulo="Reprodução" linkPara="/rebanho" linkRotulo="Ver rebanho">
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {ESTADOS_REPRODUTIVOS.map(({ chave, ver, rotulo, borda, texto }) => (
            <Link
              key={chave}
              to={`/rebanho?ver=${ver}`}
              className={cn(
                'bg-card hover:bg-muted flex flex-col items-center rounded-xl border-2 px-2 py-4 transition-colors',
                borda,
              )}
            >
              <span className={cn('text-3xl font-bold tabular-nums', texto)}>{numero(porEstado(chave))}</span>
              <span className="mt-1 text-sm font-medium">{rotulo}</span>
            </Link>
          ))}
        </div>
      </Secao>

      {aguardando.length > 0 && (
        <Painel
          titulo="Aguardando sua confirmação"
          icone={ClipboardCheck}
          tom="sucesso"
          total={aguardando.length}
          linkPara="/atividades?ver=aguardando"
          className="mt-10"
        >
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {aguardando.slice(0, 4).map((a) => (
              <li key={a.id}>
                <CartaoAtividade atividade={a} faltaMaterial={faltas.get(a.id)} className={DENTRO} />
              </li>
            ))}
          </ul>
        </Painel>
      )}

      <div className="md:grid md:grid-cols-2 md:items-start md:gap-6">
        <Painel
          titulo="Atividades pendentes"
          icone={ClipboardList}
          tom="info"
          total={carregando ? undefined : pendentes.length}
          linkPara="/atividades"
        >
          {carregando ? (
            <EstadoVazio icone={Hourglass} texto="Carregando…" />
          ) : pendentes.length === 0 ? (
            <EstadoVazio icone={CircleCheck} texto="Nenhuma atividade pendente." />
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {pendentes.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <CartaoAtividade atividade={a} faltaMaterial={faltas.get(a.id)} className={DENTRO} />
                </li>
              ))}
            </ul>
          )}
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
            <ul className="grid grid-cols-1 gap-2">
              {estoque.slice(0, 4).map((i) => (
                <li key={i.id}>
                  <CartaoItem item={i} className={DENTRO} />
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      {materiais.length > 0 && (
        <Painel
          titulo="Materiais que faltam"
          icone={PackageX}
          tom="atencao"
          total={materiais.length}
          linkPara="/atividades"
        >
          <ul className="bg-background/50 divide-y rounded-xl border">
            {materiais.slice(0, 8).map((m) => {
              const falta = m.itemId !== null && emFalta.has(m.itemId)
              return (
                <li key={m.id}>
                  <Link
                    to={`/atividades/${m.atividade.id}`}
                    className="hover:bg-muted flex items-center justify-between gap-3 px-4 py-3"
                  >
                    <span className="min-w-0">
                      <span className="block font-medium">{m.nome}</span>
                      <span className="text-muted-foreground block truncate text-sm">
                        Atividade: {m.atividade.titulo}
                      </span>
                      {m.saldo !== null && (
                        <span
                          className={cn(
                            'block text-sm',
                            falta ? 'text-alerta font-medium' : 'text-muted-foreground',
                          )}
                        >
                          No estoque: {textoQuantidade({ quantidade: m.saldo, unidade: m.unidade })}
                          {falta ? ' — falta' : ''}
                        </span>
                      )}
                    </span>
                    <span className="bg-atencao-suave text-atencao shrink-0 rounded-lg px-2.5 py-1 font-semibold tabular-nums">
                      {textoQuantidade(m)}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </Painel>
      )}

      <Painel titulo="Próximos partos (30 dias)" icone={Baby} total={carregando ? undefined : partos.length}>
        {carregando ? (
          <EstadoVazio icone={Hourglass} texto="Carregando…" />
        ) : partos.length === 0 ? (
          <EstadoVazio icone={Baby} texto="Nenhum parto previsto." />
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
      </Painel>
    </div>
  )
}
