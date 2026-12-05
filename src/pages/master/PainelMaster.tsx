import { Building2, Contact, Gauge, Syringe, Truck, UserCheck, Users } from 'lucide-react'
import { NavLink, Outlet } from 'react-router'
import { cn } from '@/lib/utils'

const ABAS = [
  { caminho: '/master/usuarios', rotulo: 'Pessoas', icone: Users },
  { caminho: '/master/fazendas', rotulo: 'Fazendas', icone: Building2 },
  { caminho: '/master/proprietarios', rotulo: 'Donos', icone: Contact },
  { caminho: '/master/semen', rotulo: 'Sêmen', icone: Syringe },
  { caminho: '/master/inseminadores', rotulo: 'Insemin.', icone: UserCheck },
  { caminho: '/master/fornecedores', rotulo: 'Fornec.', icone: Truck },
  { caminho: '/master/uso', rotulo: 'Uso', icone: Gauge },
]

/** Painel do Master: contas, acessos, fazendas, cadastros e uso do sistema. */
export function PainelMaster() {
  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Painel do Master</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Contas, acessos, fazendas, proprietários, sêmen, inseminadores, fornecedores e o uso do sistema. Só
        você vê esta área.
      </p>

      <div role="tablist" className="bg-muted mt-6 grid grid-cols-4 gap-1 rounded-xl p-1 sm:grid-cols-7">
        {ABAS.map(({ caminho, rotulo, icone: Icone }) => (
          <NavLink
            key={caminho}
            to={caminho}
            role="tab"
            className={({ isActive }) =>
              cn(
                'flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-lg px-1 text-xs font-medium transition-colors sm:text-sm',
                isActive
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )
            }
          >
            <Icone className="hidden size-4 shrink-0 sm:block" aria-hidden />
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
