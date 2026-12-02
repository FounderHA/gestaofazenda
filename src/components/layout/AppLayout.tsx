import { ChevronDown, Settings } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import banner800 from '@/assets/banner-fazenda-800.webp'
import banner1600 from '@/assets/banner-fazenda-1600.webp'
import banner800Jpg from '@/assets/banner-fazenda-800.jpg'
import banner1600Jpg from '@/assets/banner-fazenda-1600.jpg'
import { ImagemResponsiva } from '@/components/ui/imagem'
import { NAVEGACAO } from '@/app/navegacao'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { Logo } from '@/components/layout/Logo'
import { cn } from '@/lib/utils'

/**
 * Layout principal — igual no celular e no PC:
 * 1. Cabeçalho com a foto da fazenda, nome e engrenagem (Configurações).
 * 2. Abas logo abaixo. Foto e abas ficam presas no topo ao rolar.
 * 3. Conteúdo da tela.
 */
export function AppLayout() {
  const sessao = useSessaoLogada()
  const papel = papelAtual(sessao)
  const abas = NAVEGACAO.filter((i) => !i.papeis || (papel !== null && i.papeis.includes(papel)))
  const variasFazendas = sessao.fazendas.length > 1

  return (
    <div className="flex min-h-dvh flex-col">
      {/* Foto e abas ficam presas no topo ao rolar a tela. */}
      <div className="sticky top-0 z-20">
        <header className="relative isolate overflow-hidden text-white">
          <ImagemResponsiva
            webp={[
              [banner800, 800],
              [banner1600, 1600],
            ]}
            reserva={[
              [banner800Jpg, 800],
              [banner1600Jpg, 1600],
            ]}
            sizes="100vw"
            alt=""
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 -z-10 size-full object-cover object-[30%_60%]"
          />
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/30 to-black/60"
          />

          <div className="mx-auto flex h-32 w-full max-w-6xl items-start justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:h-44 md:px-10 md:pt-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link to="/" aria-label="Início" className="shrink-0">
                <Logo className="size-10 drop-shadow md:size-11" />
              </Link>
              <div className="min-w-0 leading-tight drop-shadow">
                <span className="block text-xs font-medium text-white/80">GestãoFazenda</span>
                {variasFazendas ? (
                  <Link
                    to="/fazendas"
                    className="flex min-w-0 items-center gap-1 rounded-md text-lg font-bold tracking-tight hover:underline md:text-xl"
                    aria-label={`Fazenda ${sessao.fazendaAtiva?.nome ?? ''}. Trocar de fazenda`}
                  >
                    <span className="truncate">{sessao.fazendaAtiva?.nome}</span>
                    <ChevronDown className="size-5 shrink-0" aria-hidden />
                  </Link>
                ) : (
                  <span className="block truncate text-lg font-bold tracking-tight md:text-xl">
                    {sessao.fazendaAtiva?.nome}
                  </span>
                )}
              </div>
            </div>
            <NavLink
              to="/configuracoes"
              aria-label="Configurações"
              title="Configurações"
              className={({ isActive }) =>
                cn(
                  'grid size-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/15',
                  isActive && 'bg-white/20',
                )
              }
            >
              <Settings className="size-6 drop-shadow" aria-hidden />
            </NavLink>
          </div>
        </header>

        <nav aria-label="Menu principal" className="bg-background/95 border-b backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl overflow-x-auto md:justify-center md:gap-1 md:px-6">
            {abas.map(({ caminho, rotulo, icone: Icone }) => (
              <NavLink
                key={caminho}
                to={caminho}
                end={caminho === '/'}
                className={({ isActive }) =>
                  cn(
                    'relative flex min-h-16 min-w-14 flex-1 flex-col items-center justify-center gap-1 px-0.5 text-[0.7rem] font-medium whitespace-nowrap transition-colors',
                    'md:min-h-14 md:flex-none md:flex-row md:gap-2 md:px-4 md:text-sm',
                    'after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full',
                    isActive
                      ? 'text-foreground after:bg-foreground font-semibold'
                      : 'text-muted-foreground hover:text-foreground',
                  )
                }
              >
                <Icone className="size-6 md:size-5" aria-hidden />
                {rotulo}
              </NavLink>
            ))}
          </div>
        </nav>
      </div>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] md:px-10 md:pt-8">
        <Outlet />
      </main>
    </div>
  )
}
