import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: { caixa: 'from-foreground/[0.06] border-border', icone: 'bg-muted text-foreground' },
  info: { caixa: 'from-info/30 border-info/30', icone: 'bg-info text-white' },
  sucesso: {
    caixa: 'from-sucesso/30 border-sucesso/30',
    icone: 'bg-sucesso text-white',
  },
  atencao: {
    caixa: 'from-atencao/30 border-atencao/30',
    icone: 'bg-atencao text-white',
  },
  alerta: { caixa: 'from-alerta/30 border-alerta/30', icone: 'bg-alerta text-white' },
} as const

/**
 * Cartão com número grande (Dashboard e resumos): ícone, rótulo e o número
 * com a unidade ao lado. O ícone se repete grande e apagado no canto, como
 * enfeite. Clicável quando tem destino.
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
      <Icone
        aria-hidden
        strokeWidth={1.25}
        className="text-foreground/10 pointer-events-none absolute -right-3 -bottom-4 size-24 md:size-28"
      />
      <span
        className={cn('inline-flex size-10 items-center justify-center rounded-xl shadow-sm', cores.icone)}
      >
        <Icone className="size-5" aria-hidden />
      </span>
      <span className="text-foreground/85 mt-3 block text-sm font-medium">{rotulo}</span>
      <span className="mt-1 flex items-baseline gap-1">
        <span className="text-4xl font-bold tracking-tight tabular-nums">{valor}</span>
        {unidade && <span className="text-xl font-bold">{unidade}</span>}
      </span>
    </>
  )

  const classes = cn(
    'bg-card relative block overflow-hidden rounded-3xl border bg-gradient-to-br to-transparent p-4 shadow-sm md:p-5',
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
