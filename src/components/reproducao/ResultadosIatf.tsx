import { useState } from 'react'
import { calcularTaxas, taxa, type LinhaResultado, type Taxa } from '@/lib/lotes'
import { cn } from '@/lib/utils'

const ABAS = [
  { id: 'porLote', rotulo: 'Lote', nota: 'Prenhas (IATF + touro) das vacas diagnosticadas.' },
  { id: 'porSemen', rotulo: 'Sêmen', nota: 'Prenhas da IATF das vacas inseminadas com o sêmen.' },
  { id: 'porInseminador', rotulo: 'Inseminador', nota: 'Prenhas da IATF das vacas inseminadas.' },
  {
    id: 'porTouro',
    rotulo: 'Touro',
    nota: 'Prenhas do touro entre as vacas que ficaram com ele e não pegaram a IATF.',
  },
] as const
type Aba = (typeof ABAS)[number]['id']

/** Taxas de prenhez dos lotes encerrados: geral e por lote, sêmen, inseminador e touro. */
export function ResultadosIatf({ linhas }: { linhas: LinhaResultado[] }) {
  const [aba, setAba] = useState<Aba>('porLote')
  const t = calcularTaxas(linhas)
  const prenhas = t.geral.iatf + t.geral.touro
  const atual = ABAS.find((a) => a.id === aba)!
  const lista: Taxa[] = t[aba]

  return (
    <div>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Numero rotulo="Prenhez geral" valor={`${taxa({ prenhas, total: t.geral.total })}%`} destaque />
        <Numero rotulo="Da IATF" valor={`${taxa({ prenhas: t.geral.iatf, total: t.geral.total })}%`} />
        <Numero rotulo="Vacas" valor={String(t.geral.total)} />
      </div>
      <p className="text-muted-foreground mt-2 text-xs">
        {prenhas} prenhas de {t.geral.total} vacas diagnosticadas ({t.geral.iatf} da IATF, {t.geral.touro} do
        touro).
      </p>

      <div
        role="tablist"
        aria-label="Taxa por"
        className="bg-muted mt-4 grid grid-cols-4 gap-1 rounded-xl p-1"
      >
        {ABAS.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            className={cn(
              'h-9 rounded-lg px-1 text-xs font-medium sm:text-sm',
              aba === a.id ? 'bg-card shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
            onClick={() => setAba(a.id)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      <p className="text-muted-foreground mt-2 text-xs">{atual.nota}</p>
      {lista.length === 0 ? (
        <p className="text-muted-foreground mt-2 text-sm">Nada para mostrar ainda.</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {lista.map((x) => (
            <li key={x.chave} className="bg-card rounded-xl border px-3 py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{x.rotulo}</span>
                <span className="shrink-0 text-sm tabular-nums">
                  <span className="font-bold">{taxa(x)}%</span>
                  <span className="text-muted-foreground">
                    {' '}
                    · {x.prenhas} de {x.total}
                  </span>
                </span>
              </div>
              <div className="bg-muted mt-1.5 h-2 overflow-hidden rounded-full" aria-hidden>
                <div className="bg-sucesso h-full rounded-full" style={{ width: `${taxa(x)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Numero({ rotulo, valor, destaque }: { rotulo: string; valor: string; destaque?: boolean }) {
  return (
    <div className="bg-card rounded-xl border px-2 py-2.5">
      <p className={cn('text-2xl font-bold tabular-nums', destaque && 'text-sucesso')}>{valor}</p>
      <p className="text-muted-foreground text-xs">{rotulo}</p>
    </div>
  )
}
