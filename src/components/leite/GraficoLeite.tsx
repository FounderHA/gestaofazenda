import { useState } from 'react'
import { DIAS_SEMANA, litrosBR, type DiaLeite } from '@/lib/leite'
import { cn } from '@/lib/utils'

const PERIODOS = [7, 30, 60] as const
export type Periodo = (typeof PERIODOS)[number]

function rotuloDia(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return `${DIAS_SEMANA[new Date(a, m - 1, d).getDay()]} ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`
}

/**
 * Gráfico de barras da produção diária (7, 30 ou 60 dias). A linha tracejada
 * em cada barra é a estimativa do dia. Tocar numa barra mostra o dia.
 */
export function GraficoLeite({
  dias,
  periodo,
  mudarPeriodo,
}: {
  dias: DiaLeite[]
  periodo: Periodo
  mudarPeriodo: (p: Periodo) => void
}) {
  const [escolhido, setEscolhido] = useState<string | null>(null)
  const maior = Math.max(1, ...dias.map((d) => Math.max(d.litros, d.estimado)))
  const comProducao = dias.filter((d) => d.litros > 0)
  const total = comProducao.reduce((t, d) => t + d.litros, 0)
  const media = comProducao.length ? total / comProducao.length : 0
  const dia = dias.find((d) => d.iso === escolhido) ?? dias[dias.length - 1]

  return (
    <div>
      <div role="tablist" aria-label="Período" className="bg-muted grid grid-cols-3 gap-1 rounded-xl p-1">
        {PERIODOS.map((p) => (
          <button
            key={p}
            type="button"
            role="tab"
            aria-selected={periodo === p}
            className={cn(
              'h-9 rounded-lg text-sm font-medium',
              periodo === p ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => {
              mudarPeriodo(p)
              setEscolhido(null)
            }}
          >
            {p} dias
          </button>
        ))}
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
        <Resumo rotulo="Total" valor={litrosBR(Math.round(total))} />
        <Resumo rotulo="Média por dia" valor={litrosBR(Math.round(media * 10) / 10)} />
        <Resumo rotulo="Dias lançados" valor={`${comProducao.length} de ${dias.length}`} />
      </dl>

      {/* Barras */}
      <div
        className={cn('mt-4 flex h-44 items-end', dias.length > 30 ? 'gap-px' : 'gap-1')}
        role="group"
        aria-label={`Produção dos últimos ${dias.length} dias`}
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
        <span>{dias[0] && rotuloDia(dias[0].iso)}</span>
        <span>{dias.length > 0 && rotuloDia(dias[dias.length - 1].iso)}</span>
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
