import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** Lista de opções nativa (funciona bem no celular), no visual dos campos. */
export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'bg-background focus-visible:ring-ring h-12 w-full rounded-md border px-3 text-base outline-none focus-visible:ring-2 disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}
