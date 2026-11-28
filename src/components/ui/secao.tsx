import { ArrowRight } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { cn } from '@/lib/utils'

/** Seção com rótulo em caixa alta pequena e link opcional "Ver todas →". */
export function Secao({
  titulo,
  total,
  linkPara,
  linkRotulo = 'Ver todas',
  className,
  children,
}: {
  titulo: string
  total?: number
  linkPara?: string
  linkRotulo?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section className={cn('mt-10', className)}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 className="text-muted-foreground flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
          {titulo}
          {total !== undefined && (
            <span className="bg-muted text-foreground rounded-full px-2 py-0.5 tabular-nums">{total}</span>
          )}
        </h2>
        {linkPara && (
          <Link
            to={linkPara}
            className="hover:text-muted-foreground inline-flex shrink-0 items-center gap-1 text-sm font-medium whitespace-nowrap"
          >
            {linkRotulo}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}
