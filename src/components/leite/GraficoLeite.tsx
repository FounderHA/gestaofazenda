import { useState } from 'react'
import { RotateCcw } from 'lucide-react'
import { Input } from '@/components/ui/input'
import {
  ajustarPeriodo,
  DIAS_SEMANA,
  ehDataISO,
  hojeISO,
  litrosBR,
  MESES_MAX_PERIODO,
  periodoPadrao,
  somarMeses,
  type DiaLeite,
  type Periodo,
} from '@/lib/leite'
import { cn } from '@/lib/utils'

function rotuloDia(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return `${DIAS_SEMANA[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/**
 * Gráfico de barras da produção diária no período escolhido (data inicial e
 * final; no máximo 6 meses, até hoje). A linha tracejada em cada barra é a
 * estimativa do dia. Tocar numa barra mostra o dia.
 */
export function GraficoLeite({
  dias,
  periodo,
  mudarPeriodo,
  carregando = false,
}: {
  dias: DiaLeite[]
  periodo: Periodo
  mudarPeriodo: (p: Periodo) => void
  carregando?: boolean
}) {
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const hoje = hojeISO()
  const padrao = periodoPadrao()
  const ehPadrao = periodo.inicio === padrao.inicio && periodo.fim === padrao.fim
  const maior = Math.max(1, ...dias.map((d) => Math.max(d.litros, d.estimado)))
  const comProducao = dias.filter((d) => d.litros > 0)
  const total = comProducao.reduce((t, d) => t + d.litros, 0)
  const media = comProducao.length ? total / comProducao.length : 0
  const dia = dias.find((d) => d.iso === escolhido) ?? dias[dias.length - 1]

  function mudar(campo: 'inicio' | 'fim', valor: string) {
    if (!ehDataISO(valor)) return
    mudarPeriodo(ajustarPeriodo({ ...periodo, [campo]: valor }, campo))
    setEscolhido(null)
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-sm font-medium">
          De
          <Input
            type="date"
            className="mt-1"
            aria-label="Data inicial"
            value={periodo.inicio}
            min={somarMeses(periodo.fim, -MESES_MAX_PERIODO)}
            max={periodo.fim}
            onChange={(e) => mudar('inicio', e.target.value)}
          />
        </label>
        <label className="text-sm font-medium">
          Até
          <Input
            type="date"
            className="mt-1"
            aria-label="Data final"
            value={periodo.fim}
            min={periodo.inicio}
            max={hoje}
            onChange={(e) => mudar('fim', e.target.value)}
          />
        </label>
      </div>
      <div className="text-muted-foreground mt-1.5 flex items-center justify-between gap-2 text-xs">
        <span>Até {MESES_MAX_PERIODO} meses, terminando no máximo hoje.</span>
        {!ehPadrao && (
          <button
            type="button"
            className="text-foreground inline-flex shrink-0 items-center gap-1 font-medium underline"
            onClick={() => {
              mudarPeriodo(padrao)
              setEscolhido(null)
            }}
          >
            <RotateCcw className="size-3" aria-hidden />
            Últimos 30 dias
          </button>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Resumo rotulo="Total" valor={litrosBR(Math.round(total))} />
        <Resumo rotulo="Média por dia" valor={litrosBR(Math.round(media * 10) / 10)} />
        <Resumo rotulo="Dias lançados" valor={`${comProducao.length} de ${dias.length}`} />
      </dl>

      {/* Barras */}
      <div
        className={cn(
          'mt-4 flex h-44 items-end transition-opacity',
          dias.length > 60 ? 'gap-0' : dias.length > 30 ? 'gap-px' : 'gap-1',
          carregando && 'opacity-50',
        )}
        role="group"
        aria-label={`Produção de ${rotuloDia(periodo.inicio)} a ${rotuloDia(periodo.fim)}`}
        aria-busy={carregando}
      >
        {dias.map((d) => {
          const ativo = d.iso === dia?.iso
          return (
            <button
              key={d.iso}
              type="button"
              aria-label={`${rotuloDia(d.iso)}: ${d.litros ? litrosBR(d.litros) : 'sem lançamento'}`}
              aria-pressed={ativo}
              onClick={() => setEscolhido(d.iso)}
              className="group relative h-full min-w-0 flex-1"
            >
              {d.estimado > 0 && (
                <span
                  aria-hidden
                  className="border-foreground/50 absolute inset-x-0 border-t-2 border-dashed"
                  style={{ bottom: `${(d.estimado / maior) * 100}%` }}
                />
              )}
              <span
                aria-hidden
                className={cn(
                  'absolute inset-x-0 bottom-0 rounded-t-sm transition-colors',
                  ativo ? 'bg-marca' : 'bg-info group-hover:bg-info/80',
                  d.litros === 0 && 'bg-muted',
                )}
                style={{ height: d.litros ? `${Math.max(2, (d.litros / maior) * 100)}%` : '2px' }}
              />
            </button>
          )
        })}
      </div>
      <div className="text-muted-foreground mt-1 flex justify-between text-xs tabular-nums">
        <span>{rotuloDia(periodo.inicio)}</span>
        <span>{rotuloDia(periodo.fim)}</span>
      </div>

      {dia && (
        <p className="bg-muted/60 mt-3 rounded-lg px-3 py-2 text-sm" aria-live="polite">
          <span className="font-semibold">{rotuloDia(dia.iso)}:</span>{' '}
          {dia.litros ? litrosBR(dia.litros) : 'sem lançamento'}
          {dia.estimado > 0 && (
            <span className="text-muted-foreground"> · estimado {litrosBR(Math.round(dia.estimado))}</span>
          )}
        </p>
      )}
      <p className="text-muted-foreground mt-2 text-xs">
        Barra = produção lançada (já com as correções); linha tracejada = estimativa (média dos animais nos
        dias de ordenha). Toque numa barra para ver o dia.
      </p>
    </div>
  )
}

function Resumo({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="bg-card rounded-xl border px-2 py-2">
      <dd className="font-bold tabular-nums">{valor}</dd>
      <dt className="text-muted-foreground text-xs">{rotulo}</dt>
    </div>
  )
}
