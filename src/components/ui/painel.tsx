import { ChevronRight, type LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: {
    caixa: 'border-border',
    fundo: 'from-foreground/[0.05]',
    brilho: '',
    icone: 'bg-muted text-foreground border-border',
    total: 'bg-muted',
  },
  info: {
    caixa: 'border-info/30',
    fundo: 'from-info/20',
    brilho: 'bg-info/15',
    icone: 'bg-info-suave text-info border-info/30',
    total: 'bg-info-suave text-info',
  },
  sucesso: {
    caixa: 'border-sucesso/30',
    fundo: 'from-sucesso/20',
    brilho: 'bg-sucesso/15',
    icone: 'bg-sucesso-suave text-sucesso border-sucesso/30',
    total: 'bg-sucesso-suave text-sucesso',
  },
  atencao: {
    caixa: 'border-atencao/30',
    fundo: 'from-atencao/20',
    brilho: 'bg-atencao/15',
    icone: 'bg-atencao-suave text-atencao border-atencao/30',
    total: 'bg-atencao-suave text-atencao',
  },
  alerta: {
    caixa: 'border-alerta/30',
    fundo: 'from-alerta/20',
    brilho: 'bg-alerta/15',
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
        'bg-card relative isolate mt-6 overflow-hidden rounded-3xl border shadow-md',
        'inset-shadow-[0_1px_0_rgb(255_255_255/0.06)]',
        'bg-gradient-to-br via-transparent to-transparent',
        cores.caixa,
        cores.fundo,
        className,
      )}
    >
      {/* Brilho suave no rodapé do painel, na cor do assunto. */}
      {cores.brilho && (
        <span
          aria-hidden
          className={cn(
            'pointer-events-none absolute inset-x-8 -bottom-16 -z-10 h-28 rounded-full blur-3xl',
            cores.brilho,
          )}
        />
      )}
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

/**
 * Parte de um painel (ex.: "Próximos partos" dentro de "Reprodução"). As
 * partes ficam separadas por uma linha fina; cada uma tem título, total e,
 * se quiser, um link "Ver todas".
 */
export function SubPainel({
  titulo,
  icone: Icone,
  total,
  linkPara,
  linkRotulo = 'Ver todas',
  children,
}: {
  titulo: string
  icone: LucideIcon
  total?: number
  linkPara?: string
  linkRotulo?: string
  children: ReactNode
}) {
  return (
    <div className="not-first:border-foreground/10 not-first:mt-4 not-first:border-t not-first:pt-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex min-w-0 items-center gap-2 font-semibold">
          <Icone className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span className="leading-tight">{titulo}</span>
          {total !== undefined && (
            <span className="bg-muted min-w-6 rounded-full px-2 py-0.5 text-center text-xs font-semibold tabular-nums">
              {total}
            </span>
          )}
        </h3>
        {linkPara && (
          <Link
            to={linkPara}
            aria-label={`${linkRotulo}: ${titulo}`}
            className="text-muted-foreground hover:text-foreground inline-flex h-8 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-sm font-medium whitespace-nowrap"
          >
            {linkRotulo}
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </div>
  )
}
