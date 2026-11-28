import logo from '@/assets/logo-256.webp'
import { cn } from '@/lib/utils'

/**
 * Logo do sistema: boi com gráfico de crescimento, em quadrado preto de cantos
 * arredondados. Fonte em alta resolução: public/logo.png (também gera os
 * ícones do PWA — `npm run icones`).
 */
export function Logo({ className }: { className?: string }) {
  return (
    <img
      src={logo}
      alt=""
      aria-hidden
      width={256}
      height={256}
      decoding="async"
      className={cn('shrink-0 rounded-[22%] ring-1 ring-white/15', className)}
    />
  )
}
