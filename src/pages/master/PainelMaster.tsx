import { Building2, Contact, Syringe, Users } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'

const ABAS = [
  { caminho: '/master/usuarios', rotulo: 'Pessoas', icone: Users },
  { caminho: '/master/fazendas', rotulo: 'Fazendas', icone: Building2 },
  { caminho: '/master/proprietarios', rotulo: 'Donos', icone: Contact },
  { caminho: '/master/semen', rotulo: 'Sêmen', icone: Syringe },
]

/** Painel do Master: contas, acessos e fazendas. */
export function PainelMaster() {
  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Painel do Master</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Contas, acessos, fazendas, proprietários e sêmen. Só você vê esta área.
      </p>

      <div role="tablist" className="bg-muted mt-6 grid grid-cols-4 gap-1 rounded-xl p-1">
        {ABAS.map(({ caminho, rotulo, icone: Icone }) => (
          <NavLink
            key={caminho}
            to={caminho}
            role="tab"
            className={({ isActive }) =>
              cn(
                'flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors',
                isActive
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            <Icone className="size-4" aria-hidden />
            {rotulo}
          </NavLink>
        ))}
      </div>

      <div className="mt-6">
        <Outlet />
      </div>
    </section>
  )
}
