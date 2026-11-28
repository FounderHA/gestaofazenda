import { cn } from '@/lib/utils'

/**
 * Logo do sistema (mesmo desenho de public/favicon.svg).
 * Monocromático: acompanha o tema (preto no claro, branco no escuro).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden className={cn('text-primary shrink-0', className)}>
      <rect width="512" height="512" rx="112" fill="currentColor" />
      <g className="text-primary-foreground">
        <path d="M256 104 112 200v40h24v168h240V240h24v-40z" fill="currentColor" />
      </g>
      <path d="M256 152 168 212v12h176v-12z" fill="currentColor" />
      <rect x="208" y="276" width="96" height="132" rx="6" fill="currentColor" />
      <g className="text-primary-foreground">
        <path d="M208 276l96 132M304 276l-96 132" stroke="currentColor" strokeWidth="14" />
      </g>
    </svg>
  )
}
