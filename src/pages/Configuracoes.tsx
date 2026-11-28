import type { ReactNode } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { usePreferencias } from '@/app/PreferenciasProvider'
import type { Fonte, Tema } from '@/lib/preferencias'
import { cn } from '@/lib/utils'

const TEMAS: { valor: Tema; rotulo: string; icone: typeof Sun }[] = [
  { valor: 'claro', rotulo: 'Claro', icone: Sun },
  { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
  { valor: 'sistema', rotulo: 'Automático', icone: Monitor },
]

const FONTES: { valor: Fonte; rotulo: string; amostra: string }[] = [
  { valor: 'pequena', rotulo: 'Pequena', amostra: 'text-sm' },
  { valor: 'normal', rotulo: 'Normal', amostra: 'text-base' },
  { valor: 'grande', rotulo: 'Grande', amostra: 'text-lg' },
  { valor: 'extra', rotulo: 'Extra grande', amostra: 'text-xl' },
]

export function Configuracoes() {
  const { preferencias, atualizar } = usePreferencias()

  return (
    <section className="max-w-2xl">
      <h1 className="text-2xl font-semibold">Configurações</h1>

      <fieldset className="mt-8">
        <legend className="font-medium">Tema</legend>
        <div className="mt-3 grid grid-cols-3 gap-3">
          {TEMAS.map(({ valor, rotulo, icone: Icone }) => (
            <Opcao
              key={valor}
              nome="tema"
              ativo={preferencias.tema === valor}
              rotulo={rotulo}
              aoEscolher={() => atualizar({ tema: valor })}
            >
              <Icone className="size-6" aria-hidden />
            </Opcao>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="font-medium">Tamanho da fonte</legend>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FONTES.map(({ valor, rotulo, amostra }) => (
            <Opcao
              key={valor}
              nome="fonte"
              ativo={preferencias.fonte === valor}
              rotulo={rotulo}
              aoEscolher={() => atualizar({ fonte: valor })}
            >
              <span className={cn('font-semibold', amostra)} aria-hidden>
                Aa
              </span>
            </Opcao>
          ))}
        </div>
      </fieldset>

      <p className="text-muted-foreground mt-8 text-sm">
        As preferências ficam salvas neste aparelho. Depois do login, passarão a acompanhar sua conta.
      </p>
    </section>
  )
}

function Opcao({
  nome,
  ativo,
  rotulo,
  aoEscolher,
  children,
}: {
  nome: string
  ativo: boolean
  rotulo: string
  aoEscolher: () => void
  children: ReactNode
}) {
  return (
    <label
      className={cn(
        'has-focus-visible:ring-ring flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border p-3 text-sm font-medium transition-colors has-focus-visible:ring-2',
        ativo ? 'border-primary bg-accent text-accent-foreground' : 'hover:bg-muted',
      )}
    >
      <input
        type="radio"
        name={nome}
        aria-label={rotulo}
        checked={ativo}
        onChange={aoEscolher}
        className="sr-only"
      />
      {children}
      <span>{rotulo}</span>
    </label>
  )
}
