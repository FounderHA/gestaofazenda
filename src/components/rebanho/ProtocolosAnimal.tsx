import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Pilula } from '@/components/ui/pilula'
import type { Evento } from '@/lib/eventos'
import { NOME_RESULTADO, type ProtocoloDoAnimal } from '@/lib/lotes'
import { dataBR } from '@/lib/rebanho'

const NOME_STATUS = { ativo: 'Em andamento', encerrado: 'Encerrado', cancelado: 'Cancelado' } as const

/** O que aconteceu depois do diagnóstico do lote (lançado na ficha e ligado ao lote). */
function textoDepois(e: Evento): string {
  if (e.tipo === 'diagnostico') return `Diagnóstico ${e.prenhe ? 'prenha' : 'vazia'}`
  if (e.tipo === 'parto') return 'Parto'
  return e.tipo
}

/** Lotes de IATF da vaca: sêmen, resultado do diagnóstico e o que veio depois. */
export function ProtocolosAnimal({
  protocolos,
  eventos,
}: {
  protocolos: ProtocoloDoAnimal[]
  eventos: Evento[]
}) {
  return (
    <ul className="space-y-2">
      {protocolos.map((p) => {
        const depois = eventos
          .filter((e) => e.loteId === p.loteId && !p.eventosDoLote.includes(e.id))
          .sort((a, b) => a.data.localeCompare(b.data))
        return (
          <li key={p.loteId}>
            <Link
              to={`/reproducao/lotes/${p.loteId}`}
              className="bg-card hover:bg-muted flex items-start gap-3 rounded-xl border px-3 py-3 transition-colors"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold">{p.loteNome}</span>
                  {p.status !== 'encerrado' && <Pilula tom="neutro">{NOME_STATUS[p.status]}</Pilula>}
                  {p.resultado && !p.saiuEm && (
                    <Pilula tom={p.resultado === 'vazia' ? 'alerta' : 'sucesso'}>
                      {NOME_RESULTADO[p.resultado]}
                    </Pilula>
                  )}
                </span>
                <span className="text-muted-foreground mt-0.5 block text-sm">
                  D0 {dataBR(p.inicio)}
                  {p.iatfEm && ` · IATF ${dataBR(p.iatfEm)}`}
                  {p.semen && ` · ${p.semen}`}
                  {p.comTouro && ' · com o touro'}
                </span>
                {p.saiuEm && (
                  <span className="text-muted-foreground block text-sm">
                    Saiu do lote em {dataBR(p.saiuEm)}
                    {p.motivo ? ` — ${p.motivo}` : ''}
                  </span>
                )}
                {p.diagnosticoEm && (
                  <span className="text-muted-foreground block text-sm">
                    Diagnóstico do lote em {dataBR(p.diagnosticoEm)}
                  </span>
                )}
                {depois.length > 0 && (
                  <span className="mt-1 block text-sm">
                    Depois: {depois.map((e) => `${textoDepois(e)} em ${dataBR(e.data)}`).join(' · ')}
                  </span>
                )}
              </span>
              <ChevronRight className="text-muted-foreground mt-0.5 size-5 shrink-0" aria-hidden />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
