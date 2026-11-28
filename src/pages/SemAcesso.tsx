import { LogOut } from 'lucide-react'
import { useSessaoLogada } from '@/app/sessao'
import { FundoFazenda } from '@/components/layout/FundoFazenda'
import { Button } from '@/components/ui/button'

/** Conta válida, mas sem nenhuma fazenda liberada. */
export function SemAcesso() {
  const { perfil, sair } = useSessaoLogada()
  return (
    <FundoFazenda>
      <h1 className="text-xl font-bold">Sem fazenda liberada</h1>
      <p className="text-muted-foreground mt-2 text-sm">
        A conta <strong className="text-foreground">{perfil.email}</strong> ainda não tem acesso a nenhuma
        fazenda. Peça ao responsável pelo sistema para liberar.
      </p>
      <Button variant="outline" className="mt-6 w-full" onClick={() => void sair()}>
        <LogOut aria-hidden />
        Sair
      </Button>
    </FundoFazenda>
  )
}
