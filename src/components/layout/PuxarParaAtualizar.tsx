import { useEffect, useRef, useState, type ReactNode } from 'react'
import { RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Quanto puxar (já com a resistência) para atualizar ao soltar. */
export const LIMITE_PUXAR = 70
const MAXIMO = 110
const recarregar = () => window.location.reload()

/**
 * "Puxar para atualizar" no celular: com a tela no topo, arrastar o dedo para
 * baixo mostra a setinha girando; passando do limite e soltando, atualiza
 * (recarrega o app, que também confere se há versão nova). O app instalado
 * no iPhone não tem isso sozinho, por isso é feito aqui. Só toque — o mouse
 * do PC não ativa.
 */
export function PuxarParaAtualizar({
  children,
  aoAtualizar = recarregar,
}: {
  children: ReactNode
  aoAtualizar?: () => void
}) {
  const [distancia, setDistancia] = useState(0)
  const [atualizando, setAtualizando] = useState(false)
  const inicio = useRef<{ y: number; x: number } | null>(null)
  const atual = useRef(0)

  useEffect(() => {
    function aoTocar(e: TouchEvent) {
      if (atualizando || e.touches.length !== 1 || window.scrollY > 0) return
      // Não atrapalha campos de texto nem listas que rolam sozinhas.
      const alvo = e.target
      if (alvo instanceof Element && alvo.closest('input, textarea, select, [data-sem-puxar]')) return
      inicio.current = { y: e.touches[0].clientY, x: e.touches[0].clientX }
    }
    function aoMover(e: TouchEvent) {
      if (!inicio.current) return
      const dy = e.touches[0].clientY - inicio.current.y
      const dx = Math.abs(e.touches[0].clientX - inicio.current.x)
      // Movimento para os lados (abas, gráficos) ou para cima: cancela.
      if (dy <= 0 || dx > dy || window.scrollY > 0) {
        inicio.current = null
        atual.current = 0
        setDistancia(0)
        return
      }
      const d = Math.min(MAXIMO, dy * 0.5)
      atual.current = d
      setDistancia(d)
    }
    function aoSoltar() {
      if (!inicio.current) return
      inicio.current = null
      if (atual.current >= LIMITE_PUXAR) {
        setAtualizando(true)
        setDistancia(LIMITE_PUXAR)
        aoAtualizar()
      } else {
        setDistancia(0)
      }
      atual.current = 0
    }
    window.addEventListener('touchstart', aoTocar, { passive: true })
    window.addEventListener('touchmove', aoMover, { passive: true })
    window.addEventListener('touchend', aoSoltar)
    window.addEventListener('touchcancel', aoSoltar)
    return () => {
      window.removeEventListener('touchstart', aoTocar)
      window.removeEventListener('touchmove', aoMover)
      window.removeEventListener('touchend', aoSoltar)
      window.removeEventListener('touchcancel', aoSoltar)
    }
  }, [atualizando, aoAtualizar])

  const pronto = distancia >= LIMITE_PUXAR
  const puxando = distancia > 0 && !atualizando

  return (
    <div className="relative">
      <div
        aria-hidden={distancia === 0}
        className={cn(
          'pointer-events-none absolute inset-x-0 -top-2 flex justify-center',
          distancia === 0 && 'invisible',
        )}
        style={{ height: distancia }}
      >
        <span
          role="status"
          className={cn(
            'bg-card text-foreground mt-auto mb-2 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium shadow-md',
            pronto && 'border-primary',
          )}
          style={{ opacity: Math.min(1, distancia / 40) }}
        >
          <RefreshCw
            className={cn('text-primary size-4', atualizando && 'animate-spin')}
            style={puxando ? { transform: `rotate(${distancia * 3}deg)` } : undefined}
            aria-hidden
          />
          {atualizando ? 'Atualizando…' : pronto ? 'Solte para atualizar' : 'Puxe para atualizar'}
        </span>
      </div>
      <div
        // *:mx-auto: mantém as telas estreitas centralizadas (como no <main>).
        className={cn('*:mx-auto', !puxando && 'transition-transform duration-200')}
        style={distancia ? { transform: `translateY(${distancia}px)` } : undefined}
      >
        {children}
      </div>
    </div>
  )
}
