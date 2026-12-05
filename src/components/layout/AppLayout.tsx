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
import { PuxarParaAtualizar } from '@/components/layout/PuxarParaAtualizar'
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
            className="absolute inset-0 -z-10 bg-gradient-to-b from-black/55 via-black/20 to-black/30"
          />
          {/* Borda de baixo em onda: faixa verde com brilho suave, emendando nas abas. */}
          <svg
            aria-hidden
            viewBox="0 0 1000 48"
            preserveAspectRatio="none"
            className="absolute inset-x-0 -bottom-px -z-10 h-8 w-full md:h-10"
          >
            <defs>
              <linearGradient id="faixa-topo" x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" stopColor="#15803d" />
                <stop offset="0.55" stopColor="#22c55e" />
                <stop offset="1" stopColor="#86efac" />
              </linearGradient>
            </defs>
            <path d="M0 48V30C260 50 620 10 1000 12V48Z" className="fill-background" />
            <path d="M0 24C260 44 620 4 1000 6V12C620 10 260 50 0 30Z" fill="url(#faixa-topo)" />
            <path
              d="M0 24C260 44 620 4 1000 6V12C620 10 260 50 0 30Z"
              fill="url(#faixa-topo)"
              opacity="0.35"
              transform="translate(0 -4)"
            />
          </svg>

          <div className="mx-auto flex h-36 w-full max-w-6xl items-start justify-between gap-3 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] md:h-48 md:px-10 md:pt-5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                to="/"
                aria-label="Início"
                className="border-marca shrink-0 rounded-2xl border-2 bg-black/30 p-1 shadow-lg backdrop-blur-sm"
              >
                <Logo className="size-10 md:size-11" />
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
                  'grid size-11 shrink-0 place-items-center rounded-full border border-white/25 bg-black/35 shadow-lg backdrop-blur-sm transition-colors hover:bg-black/50',
                  isActive && 'bg-marca border-marca',
                )
              }
            >
              <Settings className="size-6 drop-shadow" aria-hidden />
            </NavLink>
          </div>
        </header>

        <nav
          aria-label="Menu principal"
          className="bg-background/95 rounded-b-2xl border-b shadow-md backdrop-blur"
        >
          <div className="mx-auto flex w-full max-w-6xl gap-0.5 overflow-x-auto px-1.5 pb-1.5 md:justify-center md:gap-1 md:px-6">
            {abas.map(({ caminho, rotulo, icone: Icone }) => (
              <NavLink
                key={caminho}
                to={caminho}
                end={caminho === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-15 min-w-fit flex-1 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                    'md:min-h-12 md:flex-none md:flex-row md:gap-2 md:px-4 md:text-sm',
                    isActive
                      ? 'bg-marca text-marca-foreground font-semibold shadow-md'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                  )
                }
              >
                <Icone className="size-6 md:size-5" aria-hidden />
                {/* A cópia invisível em negrito reserva a largura: a aba escolhida
                    fica em negrito sem empurrar as outras. */}
                <span className="grid">
                  <span className="col-start-1 row-start-1">{rotulo}</span>
                  <span aria-hidden className="invisible col-start-1 row-start-1 font-semibold">
                    {rotulo}
                  </span>
                </span>
              </NavLink>
            ))}
          </div>
        </nav>
      </div>

      {/* *:mx-auto centraliza as telas mais estreitas (formulários, fichas) no
          mesmo eixo do topo e das abas. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+2rem)] *:mx-auto md:px-10 md:pt-8">
        {/* No celular, puxar a tela para baixo no topo atualiza. */}
        <PuxarParaAtualizar>
          <Outlet />
        </PuxarParaAtualizar>
      </main>
    </div>
  )
}
