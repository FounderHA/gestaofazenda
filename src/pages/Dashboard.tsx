import { CircleCheck, ClipboardList, Milk, Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoNumero } from '@/components/ui/cartao-numero'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Secao } from '@/components/ui/secao'
import { listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/*
 * Dashboard. Rebanho e reprodução já usam dados reais (Etapa 7A); atividades,
 * estoque e partos entram nas etapas desses módulos (painel completo: Etapa 11).
 */

const ESTADOS_REPRODUTIVOS = [
  { chave: 'prenha', ver: 'prenhas', rotulo: 'Prenhas', borda: 'border-sucesso', texto: 'text-sucesso' },
  {
    chave: 'inseminada',
    ver: 'inseminadas',
    rotulo: 'Inseminadas',
    borda: 'border-atencao',
    texto: 'text-atencao',
  },
  { chave: 'vazia', ver: 'vazias', rotulo: 'Vazias', borda: 'border-alerta', texto: 'text-alerta' },
] as const

export function Dashboard() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const [animais, setAnimais] = useState<Animal[]>([])

  useEffect(() => {
    let ativo = true
    listarAnimais(fazendaId)
      .then((a) => ativo && setAnimais(a))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [fazendaId])

  const ativos = animais.filter((a) => a.situacao === 'na_fazenda')
  const leite = Math.round(ativos.reduce((total, a) => total + (a.leite ?? 0), 0))
  const porEstado = (estado: string) => ativos.filter((a) => a.estado === estado).length

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Visão geral</h1>

      {/* Números principais */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:gap-4">
        <CartaoNumero rotulo="Animais ativos" valor={ativos.length} icone={CabecaBoi} para="/rebanho" />
        <CartaoNumero rotulo="Leite estimado (L/dia)" valor={leite} icone={Milk} para="/leite" />
      </div>

      {/* Estados reprodutivos (fêmeas ativas) */}
      <Secao titulo="Reprodução" linkPara="/rebanho" linkRotulo="Ver rebanho">
        <div className="grid grid-cols-3 gap-3 md:gap-4">
          {ESTADOS_REPRODUTIVOS.map(({ chave, ver, rotulo, borda, texto }) => (
            <Link
              key={chave}
              to={`/rebanho?ver=${ver}`}
              className={cn(
                'bg-card hover:bg-muted flex flex-col items-center rounded-xl border-2 px-2 py-4 transition-colors',
                borda,
              )}
            >
              <span className={cn('text-3xl font-bold tabular-nums', texto)}>{porEstado(chave)}</span>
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
