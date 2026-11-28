import { cn } from '@/lib/utils'

/** Logo do sistema (mesmo desenho de public/favicon.svg). */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden className={cn('shrink-0', className)}>
      <rect width="512" height="512" rx="112" fill="#15803d" />
      <path d="M256 104 112 200v40h24v168h240V240h24v-40z" fill="#fff" />
      <path d="M256 152 168 212v12h176v-12z" fill="#15803d" />
      <rect x="208" y="276" width="96" height="132" rx="6" fill="#15803d" />
      <path d="M208 276l96 132M304 276l-96 132" stroke="#fff" strokeWidth="14" />
    </svg>
  )
}
