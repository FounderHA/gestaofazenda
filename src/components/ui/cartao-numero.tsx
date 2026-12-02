import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: {
    caixa: 'from-foreground/[0.08] via-foreground/[0.03] border-border',
    icone: 'bg-muted text-foreground',
    brilho: 'bg-foreground/10',
    enfeite: 'text-foreground/10',
  },
  info: {
    caixa: 'from-info/40 via-info/15 border-info/40 shadow-info/10',
    icone: 'bg-info text-white shadow-info/40',
    brilho: 'bg-info/30',
    enfeite: 'text-info/30',
  },
  sucesso: {
    caixa: 'from-sucesso/40 via-sucesso/15 border-sucesso/40 shadow-sucesso/10',
    icone: 'bg-sucesso text-white shadow-sucesso/40',
    brilho: 'bg-sucesso/30',
    enfeite: 'text-sucesso/30',
  },
  atencao: {
    caixa: 'from-atencao/40 via-atencao/15 border-atencao/40 shadow-atencao/10',
    icone: 'bg-atencao text-white shadow-atencao/40',
    brilho: 'bg-atencao/30',
    enfeite: 'text-atencao/30',
  },
  alerta: {
    caixa: 'from-alerta/40 via-alerta/15 border-alerta/40 shadow-alerta/10',
    icone: 'bg-alerta text-white shadow-alerta/40',
    brilho: 'bg-alerta/30',
    enfeite: 'text-alerta/30',
  },
} as const

/**
 * Cartão com número grande (Dashboard e resumos): ícone, rótulo e o número
 * com a unidade ao lado. Fundo em degradê com um brilho suave no canto e o
 * ícone repetido grande e apagado como enfeite. Clicável quando tem destino.
 */
export function CartaoNumero({
  rotulo,
  valor,
  unidade,
  icone: Icone,
  tom = 'neutro',
  para,
}: {
  rotulo: string
  valor: number | string
  unidade?: string
  icone: LucideIcon
  tom?: keyof typeof TONS
  para?: string
}) {
  const cores = TONS[tom]
  const conteudo = (
    <>
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -top-12 -left-12 size-36 rounded-full blur-2xl',
          cores.brilho,
        )}
      />
      <Icone
        aria-hidden
        strokeWidth={1.25}
        className={cn('pointer-events-none absolute -right-3 -bottom-4 size-24 md:size-28', cores.enfeite)}
      />
      <span
        className={cn(
          'relative inline-flex size-11 items-center justify-center rounded-xl shadow-md',
          cores.icone,
        )}
      >
        <Icone className="size-6" aria-hidden />
      </span>
      <span className="text-foreground/90 relative mt-3 block text-sm font-medium md:text-base">
        {rotulo}
      </span>
      <span className="relative mt-1 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight tabular-nums md:text-5xl">{valor}</span>
        {unidade && <span className="text-xl font-bold md:text-2xl">{unidade}</span>}
      </span>
    </>
  )

  const classes = cn(
    'bg-card relative block overflow-hidden rounded-3xl border bg-gradient-to-br to-transparent p-4 shadow-lg md:p-5',
    'inset-shadow-[0_1px_0_rgb(255_255_255/0.08)]',
    cores.caixa,
  )
  return para ? (
    <Link to={para} className={cn(classes, 'hover:border-foreground/30 transition-colors')}>
      {conteudo}
    </Link>
  ) : (
    <div className={classes}>{conteudo}</div>
  )
}
