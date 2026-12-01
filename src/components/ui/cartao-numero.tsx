import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

const TONS = {
  neutro: 'bg-muted text-foreground',
  info: 'bg-info-suave text-info',
  sucesso: 'bg-sucesso-suave text-sucesso',
  atencao: 'bg-atencao-suave text-atencao',
  alerta: 'bg-alerta-suave text-alerta',
} as const

/** Cartão com número grande (Dashboard e resumos). Clicável quando tem destino. */
export function CartaoNumero({
  rotulo,
  valor,
  icone: Icone,
  tom = 'neutro',
  para,
}: {
  rotulo: string
  valor: number | string
  icone: LucideIcon
  tom?: keyof typeof TONS
  para?: string
}) {
  const conteudo = (
    <>
      <span className={cn('inline-flex size-10 items-center justify-center rounded-lg', TONS[tom])}>
        <Icone className="size-5" aria-hidden />
      </span>
      <span className="mt-4 block text-3xl font-bold tracking-tight tabular-nums">{valor}</span>
      <span className="text-muted-foreground mt-1 block text-sm font-medium">{rotulo}</span>
    </>
  )

  const classes = 'bg-card block rounded-xl border p-4 md:p-5'
  return para ? (
    <Link to={para} className={cn(classes, 'hover:border-foreground/30 transition-colors')}>
      {conteudo}
    </Link>
  ) : (
    <div className={classes}>{conteudo}</div>
  )
}
