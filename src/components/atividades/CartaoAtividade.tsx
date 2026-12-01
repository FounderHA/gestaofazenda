import { CalendarClock, ChevronRight, PackageX, User } from 'lucide-react'
import { Link } from 'react-router'
import { Pilula } from '@/components/ui/pilula'
import {
  NOME_PRIORIDADE,
  NOME_STATUS,
  TOM_PRIORIDADE,
  TOM_STATUS,
  ABERTAS,
  textoPrazo,
  type Atividade,
} from '@/lib/atividades'
import { formatarCodigo } from '@/lib/codigo-animal'
import { cn } from '@/lib/utils'

export function CartaoAtividade({
  atividade: a,
  faltaMaterial = 0,
  className,
}: {
  atividade: Atividade
  /** Quantos materiais ainda faltam comprar para esta atividade. */
  faltaMaterial?: number
  className?: string
}) {
  const aberta = ABERTAS.includes(a.status)
  const prazo = a.prazo && aberta ? textoPrazo(a.prazo) : null

  return (
    <Link
      to={`/atividades/${a.id}`}
      className={cn(
        'bg-card hover:bg-muted flex items-center gap-3 rounded-xl border px-3 py-3 transition-colors',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{a.titulo}</span>
        <span className="mt-1 flex flex-wrap items-center gap-1.5">
          <Pilula tom={TOM_STATUS[a.status]}>{NOME_STATUS[a.status]}</Pilula>
          {aberta && a.prioridade !== 'media' && (
            <Pilula tom={TOM_PRIORIDADE[a.prioridade]}>{NOME_PRIORIDADE[a.prioridade]}</Pilula>
          )}
          {aberta && faltaMaterial > 0 && (
            <Pilula tom="alerta">
              <PackageX className="size-3.5" aria-hidden />
              Falta material{faltaMaterial > 1 ? ` (${faltaMaterial})` : ''}
            </Pilula>
          )}
        </span>
        <span className="text-muted-foreground mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm">
          {prazo && (
            <span
              className={cn('inline-flex items-center gap-1', prazo.atrasada && 'text-alerta font-medium')}
            >
              <CalendarClock className="size-3.5" aria-hidden />
              {prazo.texto}
            </span>
          )}
          {a.responsavel && (
            <span className="inline-flex items-center gap-1">
              <User className="size-3.5" aria-hidden />
              {a.responsavel.nome}
            </span>
          )}
          {a.animal && (
            <span>
              Animal {formatarCodigo(a.animal.codigo)}
              {a.animal.nome ? ` — ${a.animal.nome}` : ''}
            </span>
          )}
        </span>
      </span>
      <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
    </Link>
  )
}
