import { ArrowRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: { icone: 'bg-muted text-foreground', brilho: 'from-foreground/[0.04]', total: 'bg-muted' },
  info: { icone: 'bg-info-suave text-info', brilho: 'from-info/10', total: 'bg-info-suave text-info' },
  sucesso: {
    icone: 'bg-sucesso-suave text-sucesso',
    brilho: 'from-sucesso/10',
    total: 'bg-sucesso-suave text-sucesso',
  },
  atencao: {
    icone: 'bg-atencao-suave text-atencao',
    brilho: 'from-atencao/10',
    total: 'bg-atencao-suave text-atencao',
  },
  alerta: {
    icone: 'bg-alerta-suave text-alerta',
    brilho: 'from-alerta/10',
    total: 'bg-alerta-suave text-alerta',
  },
} as const

export type TomPainel = keyof typeof TONS

/**
 * Bloco da tela inicial: um cartão próprio com ícone colorido, título,
 * total e link "Ver todas →", para cada assunto ficar bem separado.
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
    <section className={cn('bg-card mt-6 overflow-hidden rounded-2xl border shadow-sm', className)}>
      <div
        className={cn(
          'flex items-center justify-between gap-2 bg-gradient-to-b to-transparent px-3 pt-3 pb-3 sm:px-4 sm:pt-4',
          cores.brilho,
        )}
      >
        <h2 className="flex min-w-0 items-center gap-2.5 font-semibold">
          <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', cores.icone)}>
            <Icone className="size-5" aria-hidden />
          </span>
          <span className="leading-tight">{titulo}</span>
          {total !== undefined && (
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums', cores.total)}>
              {total}
            </span>
          )}
        </h2>
        {linkPara && (
          <Link
            to={linkPara}
            aria-label={`${linkRotulo}: ${titulo}`}
            className="text-muted-foreground hover:text-foreground hover:bg-muted -mr-1 inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-sm font-medium whitespace-nowrap"
          >
            {/* No celular fica só a seta, para o título caber. */}
            <span className="hidden sm:inline">{linkRotulo}</span>
            <ArrowRight className="size-5 sm:size-4" aria-hidden />
          </Link>
        )}
      </div>
      {/* Cartões e listas dentro do painel ficam um pouco mais escuros que ele. */}
      <div className="[&_.bg-card]:bg-background/50 px-3 pb-3">{children}</div>
    </section>
  )
}
