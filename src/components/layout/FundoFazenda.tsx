import type { ReactNode } from 'react'
import banner800 from '@/assets/banner-fazenda-800.webp'
import banner1600 from '@/assets/banner-fazenda-1600.webp'
import { Logo } from '@/components/layout/Logo'

/**
 * Tela cheia com a foto da fazenda ao fundo e um cartão central.
 * Usada nas telas antes do app: entrar, escolher fazenda, sem acesso.
 */
export function FundoFazenda({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <img
        src={banner800}
        srcSet={`${banner800} 800w, ${banner1600} 1600w`}
        sizes="100vw"
        alt=""
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover object-[30%_60%]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-black/55" />

      <div className="mb-6 flex items-center gap-3 text-white drop-shadow">
        <Logo className="size-11 text-white [&_g]:text-black" />
        <span className="text-2xl font-bold tracking-tight">GestãoFazenda</span>
      </div>

      <div className="bg-card text-card-foreground w-full max-w-sm rounded-2xl border p-6 shadow-xl">
        {children}
      </div>
    </div>
  )
}
