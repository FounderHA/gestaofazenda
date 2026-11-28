import { Check, ChevronRight, LogOut } from 'lucide-react'
import { useNavigate } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { FundoFazenda } from '@/components/layout/FundoFazenda'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const NOME_PAPEL = { master: 'Master', admin: 'Administrador', operator: 'Operador' } as const

/** Escolha da fazenda (quando o usuário tem acesso a mais de uma). */
export function EscolherFazenda() {
  const { perfil, fazendas, fazendaAtiva, escolherFazenda, sair } = useSessaoLogada()
  const navegar = useNavigate()

  return (
    <FundoFazenda>
      <h1 className="text-xl font-bold">Escolha a fazenda</h1>
      <p className="text-muted-foreground mt-1 text-sm">Olá, {perfil.nome.split(' ')[0]}.</p>

      <ul className="mt-5 space-y-2">
        {fazendas.map((f) => {
          const ativa = f.id === fazendaAtiva?.id
          return (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => {
                  escolherFazenda(f.id)
                  navegar('/', { replace: true })
                }}
                className={cn(
                  'hover:bg-muted flex min-h-16 w-full items-center gap-3 rounded-xl border px-4 text-left transition-colors',
                  ativa && 'border-primary bg-accent',
                )}
              >
                <span className="flex-1">
                  <span className="block font-semibold">{f.nome}</span>
                  <span className="text-muted-foreground text-sm">{NOME_PAPEL[f.papel]}</span>
                </span>
                {ativa ? (
                  <Check className="size-5" aria-label="Fazenda atual" />
                ) : (
                  <ChevronRight className="text-muted-foreground size-5" aria-hidden />
                )}
              </button>
            </li>
          )
        })}
      </ul>

      <Button variant="ghost" className="mt-4 w-full" onClick={() => void sair()}>
        <LogOut aria-hidden />
        Sair
      </Button>
    </FundoFazenda>
  )
}
