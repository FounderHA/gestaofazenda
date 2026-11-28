import { Logo } from '@/components/layout/Logo'

/** Tela exibida enquanto a sessão é verificada. */
export function Carregando() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4" role="status">
      <Logo className="size-14 animate-pulse" />
      <span className="text-muted-foreground text-sm">Carregando…</span>
    </div>
  )
}
