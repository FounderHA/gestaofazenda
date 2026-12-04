import type { ReactNode } from 'react'
import { ArrowLeftRight, ChevronRight, History, LogOut, Monitor, Moon, ShieldCheck, Sun } from 'lucide-react'
import { Link } from 'react-router'
import { usePreferencias } from '@/app/PreferenciasProvider'
import { useSessaoLogada } from '@/app/sessao'
import { DiasOrdenha } from '@/components/configuracoes/DiasOrdenha'
import { Button } from '@/components/ui/button'
import type { Fonte, Tema } from '@/lib/preferencias'
import { cn } from '@/lib/utils'
import { VERSAO_APP } from '@/lib/versao'

const TEMAS: { valor: Tema; rotulo: string; icone: typeof Sun }[] = [
  { valor: 'claro', rotulo: 'Claro', icone: Sun },
  { valor: 'escuro', rotulo: 'Escuro', icone: Moon },
  { valor: 'sistema', rotulo: 'Automático', icone: Monitor },
]

const NOME_PAPEL = { master: 'Master', admin: 'Administrador', operator: 'Operador' } as const

const FONTES: { valor: Fonte; rotulo: string; amostra: string }[] = [
  { valor: 'pequena', rotulo: 'Pequena', amostra: 'text-sm' },
  { valor: 'normal', rotulo: 'Normal', amostra: 'text-base' },
  { valor: 'grande', rotulo: 'Grande', amostra: 'text-lg' },
  { valor: 'extra', rotulo: 'Extra grande', amostra: 'text-xl' },
]

export function Configuracoes() {
  const { preferencias, atualizar } = usePreferencias()
  const { perfil, fazendas, fazendaAtiva, sair } = useSessaoLogada()

  return (
    <section className="max-w-2xl">
      <h1 className="text-2xl font-semibold">Configurações</h1>

      <section aria-labelledby="conta" className="bg-card mt-6 rounded-xl border p-4">
        <h2 id="conta" className="sr-only">
          Conta
        </h2>
        <p className="font-semibold">{perfil.nome}</p>
        <p className="text-muted-foreground text-sm">{perfil.email}</p>
        {fazendaAtiva && (
          <p className="mt-2 text-sm">
            {fazendaAtiva.nome} ·{' '}
            <span className="text-muted-foreground">{NOME_PAPEL[fazendaAtiva.papel]}</span>
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {fazendas.length > 1 && (
            <Link
              to="/fazendas"
              className="bg-background hover:bg-muted focus-visible:ring-ring inline-flex h-11 items-center gap-2 rounded-md border px-4 text-sm font-medium outline-none focus-visible:ring-2 [&_svg]:size-4"
            >
              <ArrowLeftRight aria-hidden />
              Trocar de fazenda
            </Link>
          )}
          <Button variant="outline" onClick={() => void sair()}>
            <LogOut aria-hidden />
            Sair
          </Button>
        </div>
      </section>

      {perfil.isMaster && (
        <Link
          to="/master"
          className="bg-card hover:bg-muted mt-4 flex min-h-16 items-center gap-3 rounded-xl border px-4 transition-colors"
        >
          <ShieldCheck className="size-6" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">Painel do Master</span>
            <span className="text-muted-foreground text-sm">Contas, acessos e fazendas</span>
          </span>
          <ChevronRight className="text-muted-foreground size-5" aria-hidden />
        </Link>
      )}

      {fazendaAtiva && fazendaAtiva.papel !== 'operator' && (
        <Link
          to="/historico"
          className="bg-card hover:bg-muted mt-4 flex min-h-16 items-center gap-3 rounded-xl border px-4 transition-colors"
        >
          <History className="size-6" aria-hidden />
          <span className="flex-1">
            <span className="block font-semibold">Histórico</span>
            <span className="text-muted-foreground text-sm">Quem fez o quê e quando</span>
          </span>
          <ChevronRight className="text-muted-foreground size-5" aria-hidden />
        </Link>
      )}

      {fazendaAtiva && fazendaAtiva.papel !== 'operator' && fazendaAtiva.tanque && (
        <DiasOrdenha fazendaId={fazendaAtiva.id} fazendaNome={fazendaAtiva.nome} />
      )}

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
        As preferências ficam salvas na sua conta e valem em qualquer aparelho em que você entrar.
      </p>
      <p className="text-muted-foreground mt-6 text-xs">Versão do app: {VERSAO_APP}</p>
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
