import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: {
    caixa: 'border-border',
    fundo: 'from-foreground/[0.04]',
    icone: 'bg-muted text-foreground border-border',
    total: 'bg-muted',
  },
  info: {
    caixa: 'border-info/25',
    fundo: 'from-info/15',
    icone: 'bg-info-suave text-info border-info/30',
    total: 'bg-info-suave text-info',
  },
  sucesso: {
    caixa: 'border-sucesso/25',
    fundo: 'from-sucesso/15',
    icone: 'bg-sucesso-suave text-sucesso border-sucesso/30',
    total: 'bg-sucesso-suave text-sucesso',
  },
  atencao: {
    caixa: 'border-atencao/25',
    fundo: 'from-atencao/15',
    icone: 'bg-atencao-suave text-atencao border-atencao/30',
    total: 'bg-atencao-suave text-atencao',
  },
  alerta: {
    caixa: 'border-alerta/25',
    fundo: 'from-alerta/15',
    icone: 'bg-alerta-suave text-alerta border-alerta/30',
    total: 'bg-alerta-suave text-alerta',
  },
} as const

export type TomPainel = keyof typeof TONS

/**
 * Bloco de assunto: cartão próprio com fundo levemente colorido, ícone,
 * título e, à direita, o total e a seta para ver tudo.
 */
export function Painel({
  titulo,
  icone: Icone,
  tom = 'neutro',
  total,
  linkPara,
  linkRotulo = 'Ver todas',
  className,
  children,
}: {
  titulo: string
  icone: LucideIcon
  tom?: TomPainel
  total?: number
  linkPara?: string
  linkRotulo?: string
  className?: string
  children: ReactNode
}) {
  const cores = TONS[tom]
  return (
    <section
      className={cn(
        'bg-card mt-6 overflow-hidden rounded-3xl border shadow-sm',
        'bg-gradient-to-br via-transparent to-transparent',
        cores.caixa,
        cores.fundo,
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-3 sm:px-4 sm:pt-4">
        <h2 className="flex min-w-0 items-center gap-3 text-lg font-semibold">
          <span
            className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl border', cores.icone)}
          >
            <Icone className="size-5" aria-hidden />
          </span>
          <span className="leading-tight">{titulo}</span>
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {total !== undefined && (
            <span
              className={cn(
                'min-w-8 rounded-full px-2.5 py-1 text-center text-sm font-semibold tabular-nums',
                cores.total,
              )}
            >
              {total}
            </span>
          )}
          {linkPara && (
            <Link
              to={linkPara}
              aria-label={`${linkRotulo}: ${titulo}`}
              className="bg-background/40 hover:bg-muted text-muted-foreground hover:text-foreground inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-xl border px-2 text-sm font-medium whitespace-nowrap"
            >
              {/* No celular fica só a seta, para o título caber. */}
              <span className="hidden pl-1 sm:inline">{linkRotulo}</span>
              <ChevronRight className="size-5" aria-hidden />
            </Link>
          )}
        </div>
      </div>
      {/* Cartões e listas dentro do painel ficam um pouco mais escuros que ele. */}
      <div className="[&_.bg-card]:bg-background/50 px-3 pb-3 sm:px-4 sm:pb-4">{children}</div>
    </section>
  )
}
