import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Receipt } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Painel } from '@/components/ui/painel'
import { ChartColumn, ChartPie } from 'lucide-react'
import {
  listarDespesas,
  mesAtual,
  nomeMes,
  reais,
  somarMeses,
  totalPorCategoria,
  totalPorMes,
  type Despesa,
} from '@/lib/financas'
import { dataBR } from '@/lib/rebanho'

/** Finanças (Admin/Master): despesas do mês de competência, por categoria e nos últimos 6 meses. */
export function Financas() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const [params, setParams] = useSearchParams()
  const hoje = mesAtual()
  const pedido = params.get('mes')
  const mes = pedido && /^\d{4}-\d{2}$/.test(pedido) ? pedido : hoje
  const inicio = somarMeses(mes, -5)
  const chave = fazendaId + mes
  // Resultado guardado com a chave da consulta: ao trocar de mês, volta a "carregando".
  const [carga, setCarga] = useState<{ chave: string; lista: Despesa[] | null; erro: boolean } | null>(null)
  const lista = carga?.chave === chave ? carga.lista : null
  const erro = carga?.chave === chave && carga.erro

  useEffect(() => {
    let ativo = true
    listarDespesas(fazendaId, inicio, mes)
      .then((l) => ativo && setCarga({ chave: fazendaId + mes, lista: l, erro: false }))
      .catch(() => ativo && setCarga({ chave: fazendaId + mes, lista: null, erro: true }))
    return () => {
      ativo = false
    }
  }, [fazendaId, inicio, mes])

  const doMes = useMemo(() => (lista ?? []).filter((d) => d.competencia === mes), [lista, mes])
  const total = doMes.reduce((t, d) => t + d.valor, 0)
  const categorias = totalPorCategoria(doMes)
  const porMes = totalPorMes(lista ?? [])
  const meses = Array.from({ length: 6 }, (_, i) => somarMeses(inicio, i))
  const maiorMes = Math.max(1, ...meses.map((m) => porMes.get(m) ?? 0))
  const irPara = (m: string) => setParams(m === hoje ? {} : { mes: m }, { replace: true })

  return (
    <div>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Finanças</h1>
        <Link
          to={`/financas/nova?mes=${mes}`}
          className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-medium [&_svg]:size-4"
        >
          <Plus aria-hidden />
          Nova despesa
        </Link>
      </div>

      {/* Mês de competência */}
      <div className="bg-card mt-6 flex items-center justify-between rounded-xl border p-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Mês anterior"
          onClick={() => irPara(somarMeses(mes, -1))}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <div className="text-center">
          <p className="text-muted-foreground text-xs font-medium">Competência</p>
          <p className="font-semibold first-letter:uppercase">{nomeMes(mes)}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Próximo mês"
          disabled={mes >= hoje}
          onClick={() => irPara(somarMeses(mes, 1))}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Não foi possível carregar as despesas. Confira a internet e tente de novo.
        </p>
      )}

      <div className="bg-card mt-4 rounded-xl border p-4 md:p-5">
        <p className="text-muted-foreground text-sm font-medium">Total de despesas no mês</p>
        <p className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
          {lista === null ? '—' : reais(total)}
        </p>
        <p className="text-muted-foreground mt-1 text-sm">
          {lista === null ? ' ' : `${doMes.length} ${doMes.length === 1 ? 'lançamento' : 'lançamentos'}`}
        </p>
      </div>

      <div className="md:grid md:grid-cols-2 md:gap-6">
        <Painel icone={ChartPie} tom="info" titulo="Por categoria">
          {categorias.length === 0 ? (
            <EstadoVazio icone={Receipt} texto={lista === null ? 'Carregando…' : 'Nenhuma despesa no mês.'} />
          ) : (
            <ul className="space-y-3">
              {categorias.map((c) => (
                <li key={c.categoria.id} className="text-sm">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">{c.categoria.nome}</span>
                    <span className="tabular-nums">
                      <strong>{reais(c.total)}</strong>
                      <span className="text-muted-foreground ml-1.5 text-xs">
                        {Math.round((c.total / total) * 100)}%
                      </span>
                    </span>
                  </div>
                  <span className="bg-muted mt-1 block h-2 overflow-hidden rounded-full" aria-hidden>
                    <span
                      className="bg-info block h-full rounded-full"
                      style={{ width: `${(c.total / total) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Painel>

        <Painel icone={ChartColumn} tom="info" titulo="Últimos 6 meses">
          <ul className="space-y-2">
            {meses.map((m) => {
              const valor = porMes.get(m) ?? 0
              return (
                <li key={m}>
                  <button
                    type="button"
                    onClick={() => irPara(m)}
                    aria-current={m === mes ? 'true' : undefined}
                    className="hover:bg-muted grid w-full grid-cols-[4rem_1fr_auto] items-center gap-3 rounded-md px-1 py-0.5 text-left text-sm"
                  >
                    <span className={m === mes ? 'font-semibold' : 'text-muted-foreground'}>
                      {nomeMes(m, true)}
                    </span>
                    <span className="bg-muted relative h-5 overflow-hidden rounded-md" aria-hidden>
                      <span
                        className={
                          m === mes
                            ? 'bg-info absolute inset-y-0 left-0 rounded-md'
                            : 'bg-info/40 absolute inset-y-0 left-0 rounded-md'
                        }
                        style={{ width: `${(valor / maiorMes) * 100}%` }}
                      />
                    </span>
                    <span className="w-28 text-right font-semibold tabular-nums">
                      {lista === null ? '—' : valor ? reais(valor) : '—'}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Painel>
      </div>

      <Painel icone={Receipt} titulo="Lançamentos do mês" total={lista === null ? undefined : doMes.length}>
        {doMes.length === 0 ? (
          <EstadoVazio icone={Receipt} texto={lista === null ? 'Carregando…' : 'Nenhuma despesa no mês.'} />
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {doMes.map((d) => (
              <li key={d.id}>
                <Link
                  to={`/financas/${d.id}`}
                  className="hover:bg-muted flex items-center justify-between gap-4 px-4 py-3"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{d.descricao}</span>
                    <span className="text-muted-foreground block text-xs">
                      {d.categoria.nome} · pago em {dataBR(d.data)}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{reais(d.valor)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Painel>
    </div>
  )
}
