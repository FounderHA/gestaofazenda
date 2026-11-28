import { CircleCheck, ClipboardList, Milk, Package, PawPrint } from 'lucide-react'
import { Link } from 'react-router'
import { CartaoNumero } from '@/components/ui/cartao-numero'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Secao } from '@/components/ui/secao'
import { cn } from '@/lib/utils'

/*
 * Dashboard — estrutura visual da Etapa 5.1.
 * Os números são zero por enquanto; os dados reais entram na Etapa 11.
 */

const ESTADOS_REPRODUTIVOS = [
  { rotulo: 'Prenhas', valor: 0, borda: 'border-sucesso', texto: 'text-sucesso' },
  { rotulo: 'Inseminadas', valor: 0, borda: 'border-atencao', texto: 'text-atencao' },
  { rotulo: 'Vazias', valor: 0, borda: 'border-alerta', texto: 'text-alerta' },
] as const

export function Dashboard() {
  return (
    <div>
      <header>
        <p className="text-muted-foreground text-sm font-medium">Fazenda</p>
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Visão geral</h1>
      </header>

      {/* Números principais */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4">
        <CartaoNumero rotulo="Animais ativos" valor={0} icone={PawPrint} para="/rebanho" />
        <CartaoNumero rotulo="Leite estimado (L/dia)" valor={0} icone={Milk} para="/leite" />
      </div>

      {/* Estados reprodutivos (fêmeas ativas) */}
      <Secao titulo="Reprodução" linkPara="/rebanho" linkRotulo="Ver rebanho">
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {ESTADOS_REPRODUTIVOS.map(({ rotulo, valor, borda, texto }) => (
            <Link
              key={rotulo}
              to="/rebanho"
              className={cn(
                'bg-card hover:bg-muted flex flex-col items-center rounded-xl border-2 px-2 py-4 transition-colors',
                borda,
              )}
            >
              <span className={cn('text-3xl font-bold tabular-nums', texto)}>{valor}</span>
              <span className="mt-1 text-sm font-medium">{rotulo}</span>
            </Link>
          ))}
        </div>
      </Secao>

      <div className="md:grid md:grid-cols-2 md:gap-6">
        <Secao titulo="Atividades pendentes" total={0} linkPara="/atividades">
          <EstadoVazio icone={CircleCheck} texto="Nenhuma atividade pendente." />
        </Secao>

        <Secao titulo="Estoque abaixo do mínimo" total={0} linkPara="/estoque">
          <EstadoVazio icone={Package} texto="Nenhum item precisa de reposição." />
        </Secao>
      </div>

      <Secao titulo="Próximos partos (30 dias)" total={0}>
        <EstadoVazio icone={ClipboardList} texto="Nenhum parto previsto." />
      </Secao>
    </div>
  )
}
