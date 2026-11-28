import { Baby, Flag, MessageSquare, Pill, Scale, Stethoscope, Syringe } from 'lucide-react'
import { Link } from 'react-router'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { formatarCodigo } from '@/lib/codigo-animal'
import { dinheiro, type Evento, type TipoEvento } from '@/lib/eventos'
import { dataBR, NOME_SITUACAO } from '@/lib/rebanho'

const ICONE: Record<TipoEvento, typeof Flag> = {
  situacao: Flag,
  inseminacao: Syringe,
  diagnostico: Stethoscope,
  parto: Baby,
  observacao: MessageSquare,
  pesagem: Scale,
  medicacao: Pill,
}

function titulo(e: Evento): string {
  switch (e.tipo) {
    case 'situacao':
      return `Situação: ${NOME_SITUACAO[e.novaSituacao!]}`
    case 'inseminacao':
      return 'Inseminação'
    case 'diagnostico':
      return e.prenhe ? 'Diagnóstico positivo (prenha)' : 'Diagnóstico negativo (vazia)'
    case 'parto':
      return 'Parto'
    case 'observacao':
      return 'Observação'
    case 'pesagem':
      return `Pesagem: ${e.peso?.toLocaleString('pt-BR')} kg`
    case 'medicacao':
      return `Medicação: ${e.medicamento}`
  }
}

/** Linha do tempo do animal (mais recente primeiro). Eventos não se apagam. */
export function HistoricoAnimal({ eventos }: { eventos: Evento[] }) {
  if (eventos.length === 0) return <EstadoVazio icone={MessageSquare} texto="Nenhum registro ainda." />

  return (
    <ol className="relative space-y-3 border-l pl-6">
      {eventos.map((e) => {
        const Icone = ICONE[e.tipo]
        const detalhes: string[] = []
        if (e.tipo === 'inseminacao') {
          if (e.semen) detalhes.push(`Sêmen ${e.semen.codigo} — ${e.semen.touro}`)
          if (e.inseminador) detalhes.push(`Inseminador: ${e.inseminador}`)
          if (e.previsaoParto) detalhes.push(`Previsão de parto: ${dataBR(e.previsaoParto)}`)
        }
        if (e.tipo === 'situacao' && e.novaSituacao === 'vendida') {
          if (e.comprador) detalhes.push(`Comprador: ${e.comprador}`)
          if (e.peso !== null) detalhes.push(`Peso: ${e.peso.toLocaleString('pt-BR')} kg`)
          if (e.valor !== null) detalhes.push(`Valor: ${dinheiro(e.valor)}`)
        }
        if (e.tipo === 'situacao' && e.causa) detalhes.push(`Causa: ${e.causa}`)
        if (e.tipo === 'medicacao' && e.dose) detalhes.push(`Dose: ${e.dose}`)

        return (
          <li key={e.id} className="relative">
            <span className="bg-card absolute top-0.5 -left-[2.1rem] grid size-8 place-items-center rounded-full border">
              <Icone className="size-4" aria-hidden />
            </span>
            <div className="bg-card rounded-xl border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="font-semibold">{titulo(e)}</p>
                <p className="text-muted-foreground text-sm tabular-nums">{dataBR(e.data)}</p>
              </div>
              {detalhes.length > 0 && (
                <ul className="mt-1 text-sm">
                  {detalhes.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              )}
              {e.tipo === 'parto' && e.bezerro && (
                <Link
                  to={`/rebanho/${e.bezerro.id}`}
                  className="mt-1 inline-block text-sm font-medium underline"
                >
                  Cria: {formatarCodigo(e.bezerro.codigo)}
                  {e.bezerro.nome ? ` — ${e.bezerro.nome}` : ''}
                </Link>
              )}
              {e.obs && <p className="mt-1 text-sm whitespace-pre-line">{e.obs}</p>}
              {e.autor && <p className="text-muted-foreground mt-1 text-xs">por {e.autor}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
