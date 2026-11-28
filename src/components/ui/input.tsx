import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Campo de texto no padrão shadcn/ui, com altura confortável para toque. */
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'bg-background placeholder:text-muted-foreground focus-visible:ring-ring flex h-12 w-full rounded-md border px-3 text-base outline-none focus-visible:ring-2 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
