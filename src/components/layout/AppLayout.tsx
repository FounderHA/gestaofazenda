import type { ReactNode } from 'react'
import { Menu } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { NAVEGACAO } from '@/app/navegacao'
import { Logo } from '@/components/layout/Logo'
import { cn } from '@/lib/utils'

const itensBarra = NAVEGACAO.filter((i) => i.barraInferior)

/**
 * Layout principal.
 * - PC/tablet (md+): menu lateral fixo.
 * - Celular: cabeçalho simples + barra de abas na parte inferior.
 */
export function AppLayout() {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      {/* Menu lateral (PC) */}
      <aside className="bg-card hidden border-r md:sticky md:top-0 md:flex md:h-dvh md:flex-col">
        <div className="flex h-16 items-center gap-2 border-b px-5">
          <Logo className="size-8" />
          <span className="font-semibold">GestãoFazenda</span>
        </div>
        <nav aria-label="Menu principal" className="flex flex-1 flex-col gap-1 p-3">
          {NAVEGACAO.map(({ caminho, rotulo, icone: Icone }) => (
            <NavLink
              key={caminho}
              to={caminho}
              end={caminho === '/'}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                )
              }
            >
              <Icone className="size-5" aria-hidden />
              {rotulo}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col">
        {/* Cabeçalho (celular) */}
        <header className="bg-card sticky top-0 z-10 flex h-14 items-center gap-2 border-b px-4 pt-[env(safe-area-inset-top)] md:hidden">
          <Logo className="size-7" />
          <span className="font-semibold">GestãoFazenda</span>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-24 md:p-8">
          <Outlet />
        </main>

        {/* Barra de abas (celular) */}
        <nav
          aria-label="Abas"
          className="bg-card fixed inset-x-0 bottom-0 z-10 grid grid-cols-6 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {itensBarra.map(({ caminho, rotuloCurto, icone: Icone }) => (
            <AbaInferior key={caminho} caminho={caminho} rotulo={rotuloCurto}>
              <Icone className="size-6" aria-hidden />
            </AbaInferior>
          ))}
          <AbaInferior caminho="/mais" rotulo="Mais">
            <Menu className="size-6" aria-hidden />
          </AbaInferior>
        </nav>
      </div>
    </div>
  )
}

function AbaInferior({
  caminho,
  rotulo,
  children,
}: {
  caminho: string
  rotulo: string
  children: ReactNode
}) {
  return (
    <NavLink
      to={caminho}
      end={caminho === '/'}
      className={({ isActive }) =>
        cn(
          'flex min-h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-medium',
          isActive ? 'text-primary' : 'text-muted-foreground',
        )
      }
    >
      {children}
      <span className="max-w-full truncate px-0.5">{rotulo}</span>
    </NavLink>
  )
}
