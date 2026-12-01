import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/**
 * Pílula para contadores e estados (ex.: "Prenhas 42", "Estoque baixo").
 * A cor nunca aparece sozinha: sempre há texto junto.
 */
const pilulaVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
  {
    variants: {
      tom: {
        neutro: 'bg-muted text-foreground',
        sucesso: 'bg-sucesso-suave text-sucesso',
        atencao: 'bg-atencao-suave text-atencao',
        alerta: 'bg-alerta-suave text-alerta',
        info: 'bg-info-suave text-info',
        destaque: 'bg-primary text-primary-foreground',
      },
    },
    defaultVariants: { tom: 'neutro' },
  },
)

export function Pilula({
  className,
  tom,
  ...props
}: ComponentProps<'span'> & VariantProps<typeof pilulaVariants>) {
  return <span className={cn(pilulaVariants({ tom }), className)} {...props} />
}
