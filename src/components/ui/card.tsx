import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Cartão base: borda sutil, cantos arredondados, sem sombra pesada. */
export function Card({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('bg-card text-card-foreground rounded-xl border', className)} {...props} />
}
