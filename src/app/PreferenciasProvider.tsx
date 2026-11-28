import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  aplicarPreferencias,
  lerPreferencias,
  salvarPreferencias,
  type Preferencias,
} from '@/lib/preferencias'

interface PreferenciasContexto {
  preferencias: Preferencias
  atualizar: (mudanca: Partial<Preferencias>) => void
}

const Contexto = createContext<PreferenciasContexto | null>(null)

export function PreferenciasProvider({ children }: { children: ReactNode }) {
  const [preferencias, setPreferencias] = useState<Preferencias>(lerPreferencias)

  useEffect(() => {
    aplicarPreferencias(preferencias)
    salvarPreferencias(preferencias)

    if (preferencias.tema !== 'sistema' || typeof matchMedia !== 'function') return
    // No modo "sistema", acompanha a troca de tema do aparelho em tempo real.
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const aoMudar = () => aplicarPreferencias(preferencias)
    mq.addEventListener('change', aoMudar)
    return () => mq.removeEventListener('change', aoMudar)
  }, [preferencias])

  const atualizar = useCallback((mudanca: Partial<Preferencias>) => {
    setPreferencias((atual) => ({ ...atual, ...mudanca }))
  }, [])

  const valor = useMemo(() => ({ preferencias, atualizar }), [preferencias, atualizar])
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

// eslint-disable-next-line react/only-export-components
export function usePreferencias() {
  const ctx = useContext(Contexto)
  if (!ctx) throw new Error('usePreferencias precisa estar dentro de <PreferenciasProvider>')
  return ctx
}
