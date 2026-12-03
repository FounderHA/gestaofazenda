import { useState } from 'react'
import { ChevronLeft, ChevronRight, CircleCheck, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Pilula } from '@/components/ui/pilula'
import {
  diaMes,
  gradeDoMes,
  hojeISO,
  NOMES_MES,
  situacaoPasso,
  type ItemCalendario,
  type SituacaoPasso,
} from '@/lib/lotes'
import { rotuloDia } from '@/lib/reproducao'
import { cn } from '@/lib/utils'

const SEMANA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const SEMANA_EXTENSO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Cor da bolinha do dia, conforme o tipo e a situação do passo. */
function corDoPonto(i: ItemCalendario, situacao: SituacaoPasso): string {
  if (situacao === 'feito') return 'bg-muted-foreground/50'
  if (situacao === 'atrasado') return 'bg-alerta'
  if (i.tipo === 'iatf') return 'bg-marca'
  if (i.tipo === 'passo') return 'bg-atencao'
  return 'bg-info'
}

function tituloDoDia(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  const semana = SEMANA_EXTENSO[new Date(Date.UTC(a, m - 1, d)).getUTCDay()]
  return `${semana}, ${d} de ${NOMES_MES[m - 1].toLowerCase()}`
}

/**
 * Calendário do mês com os passos dos lotes de IATF. Os dias com algo para
 * fazer ganham bolinhas; tocar no dia mostra a lista embaixo.
 */
export function CalendarioAgenda({ itens }: { itens: ItemCalendario[] }) {
  const hoje = hojeISO()
  const [ano, setAno] = useState(() => Number(hoje.slice(0, 4)))
  const [mes, setMes] = useState(() => Number(hoje.slice(5, 7)) - 1)
  const [selecionado, setSelecionado] = useState(hoje)

  const porDia = new Map<string, ItemCalendario[]>()
  for (const i of itens) porDia.set(i.data, [...(porDia.get(i.data) ?? []), i])
  const atrasados = itens.filter((i) => situacaoPasso(i) === 'atrasado')
  const doDia = porDia.get(selecionado) ?? []

  function mudarMes(delta: number) {
    const d = new Date(Date.UTC(ano, mes + delta, 1))
    setAno(d.getUTCFullYear())
    setMes(d.getUTCMonth())
  }
  function irParaHoje() {
    setAno(Number(hoje.slice(0, 4)))
    setMes(Number(hoje.slice(5, 7)) - 1)
    setSelecionado(hoje)
  }
  const mesDeHoje = ano === Number(hoje.slice(0, 4)) && mes === Number(hoje.slice(5, 7)) - 1

  return (
    <div>
      {atrasados.length > 0 && (
        <div className="bg-alerta-suave text-alerta mb-3 rounded-xl px-3 py-2.5 text-sm">
          <p className="flex items-center gap-1.5 font-semibold">
            <TriangleAlert className="size-4" aria-hidden />
            {atrasados.length} {atrasados.length === 1 ? 'passo atrasado' : 'passos atrasados'}
          </p>
          <ul className="mt-1 space-y-0.5">
            {atrasados.map((i) => (
              <li key={i.passoId}>
                <Link to={`/reproducao/lotes/${i.loteId}`} className="hover:underline">
                  {diaMes(i.data)} · {i.loteNome} · {rotuloDia(i.dia)} — {i.nome}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Mês */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Mês anterior"
          className="hover:bg-muted grid size-10 place-items-center rounded-xl border"
          onClick={() => mudarMes(-1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <div className="text-center">
          <p className="font-semibold" aria-live="polite">
            {NOMES_MES[mes]} de {ano}
          </p>
          {!mesDeHoje && (
            <button type="button" className="text-muted-foreground text-xs underline" onClick={irParaHoje}>
              Voltar para hoje
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Próximo mês"
          className="hover:bg-muted grid size-10 place-items-center rounded-xl border"
          onClick={() => mudarMes(1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>

      {/* Grade */}
      <table className="mt-3 w-full table-fixed border-separate border-spacing-1">
        <thead>
          <tr>
            {SEMANA.map((s, n) => (
              <th key={n} scope="col" className="text-muted-foreground pb-1 text-xs font-medium">
                <abbr title={SEMANA_EXTENSO[n]} className="no-underline">
                  {s}
                </abbr>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {gradeDoMes(ano, mes).map((semana, n) => (
            <tr key={n}>
              {semana.map((dia, k) => {
                if (!dia) return <td key={k} />
                const lista = porDia.get(dia) ?? []
                const ehHoje = dia === hoje
                const ehSelecionado = dia === selecionado
                return (
                  <td key={k} className="p-0">
                    <button
                      type="button"
                      aria-pressed={ehSelecionado}
                      aria-label={`${tituloDoDia(dia)}${lista.length ? `, ${lista.length} ${lista.length === 1 ? 'passo' : 'passos'}` : ''}`}
                      onClick={() => setSelecionado(dia)}
                      className={cn(
                        'flex h-12 w-full flex-col items-center justify-center gap-1 rounded-xl text-sm font-medium tabular-nums transition-colors',
                        ehSelecionado
                          ? 'bg-marca text-marca-foreground shadow-md'
                          : lista.length
                            ? 'bg-background/60 hover:bg-muted border'
                            : 'hover:bg-muted',
                        ehHoje && !ehSelecionado && 'ring-marca ring-2',
                      )}
                    >
                      {Number(dia.slice(8))}
                      <span className="flex h-1.5 gap-0.5">
                        {lista.slice(0, 3).map((i) => (
                          <span
                            key={i.passoId}
                            className={cn(
                              'size-1.5 rounded-full',
                              ehSelecionado ? 'bg-marca-foreground' : corDoPonto(i, situacaoPasso(i)),
                            )}
                          />
                        ))}
                      </span>
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      {/* O que fazer no dia escolhido */}
      <div className="border-foreground/10 mt-3 border-t pt-3">
        <h3 className="font-semibold first-letter:uppercase">
          {selecionado === hoje ? 'Hoje, ' : ''}
          {tituloDoDia(selecionado)}
        </h3>
        {doDia.length === 0 ? (
          <p className="text-muted-foreground mt-1 text-sm">Nada marcado para este dia.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {doDia.map((i) => {
              const situacao = situacaoPasso(i)
              return (
                <li key={i.passoId}>
                  <Link
                    to={`/reproducao/lotes/${i.loteId}`}
                    className="bg-card hover:bg-muted flex items-center gap-3 rounded-xl border px-3 py-2.5 transition-colors"
                  >
                    <span
                      className={cn(
                        'w-12 shrink-0 rounded-md px-1.5 py-0.5 text-center text-sm font-bold tabular-nums',
                        i.tipo === 'iatf'
                          ? 'bg-marca text-marca-foreground'
                          : i.tipo === 'passo'
                            ? 'bg-atencao-suave text-atencao'
                            : 'bg-info-suave text-info',
                      )}
                    >
                      {rotuloDia(i.dia)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn('block font-medium', situacao === 'feito' && 'line-through opacity-70')}
                      >
                        {i.nome}
                      </span>
                      <span className="text-muted-foreground block text-sm">
                        {i.loteNome} · {i.vacas} {i.vacas === 1 ? 'vaca' : 'vacas'}
                      </span>
                    </span>
                    {situacao === 'feito' && (
                      <CircleCheck className="text-sucesso size-5 shrink-0" aria-label="Feito" />
                    )}
                    {situacao === 'atrasado' && <Pilula tom="alerta">Atrasado</Pilula>}
                    <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
