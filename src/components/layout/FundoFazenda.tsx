import type { ReactNode } from 'react'
import fundo900 from '@/assets/login-fazenda-900.webp'
import fundo1672 from '@/assets/login-fazenda-1672.webp'
import fundo900Jpg from '@/assets/login-fazenda-900.jpg'
import fundo1672Jpg from '@/assets/login-fazenda-1672.jpg'
import { ImagemResponsiva } from '@/components/ui/imagem'
import { Logo } from '@/components/layout/Logo'

/**
 * Tela cheia com a foto da fazenda ao fundo e um cartão central.
 * Usada nas telas antes do app: entrar, escolher fazenda, sem acesso.
 */
export function FundoFazenda({ children }: { children: ReactNode }) {
  return (
    <div className="relative isolate flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <ImagemResponsiva
        webp={[
          [fundo900, 900],
          [fundo1672, 1672],
        ]}
        reserva={[
          [fundo900Jpg, 900],
          [fundo1672Jpg, 1672],
        ]}
        sizes="100vw"
        alt=""
        decoding="async"
        className="absolute inset-0 -z-10 size-full object-cover object-[28%_center]"
      />
      <div aria-hidden className="absolute inset-0 -z-10 bg-black/45" />

      <div className="mb-6 flex items-center gap-3 text-white drop-shadow">
        <Logo className="size-12" />
        <span className="text-2xl font-bold tracking-tight">GestãoFazenda</span>
      </div>

      <div className="bg-card text-card-foreground w-full max-w-sm rounded-2xl border p-6 shadow-xl">
        {children}
      </div>
    </div>
  )
}
