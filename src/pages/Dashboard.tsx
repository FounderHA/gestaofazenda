import { Baby, CircleCheck, Droplets, Milk, Package } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoAtividade } from '@/components/atividades/CartaoAtividade'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { CartaoItem } from '@/pages/estoque/Estoque'
import { CartaoNumero } from '@/components/ui/cartao-numero'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Secao } from '@/components/ui/secao'
import { ABERTAS, listarAtividades, ordenar, type Atividade } from '@/lib/atividades'
import { alerta, listarItens, type Item } from '@/lib/estoque'
import { estimativa, obterDiasOrdenha, obterMontante } from '@/lib/leite'
import { diasAte, proximosPartos, type PartoPrevisto } from '@/lib/eventos'
import { dataBR, listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/*
 * Dashboard. Rebanho, reprodução, partos, atividades e estoque já usam dados
 * reais (leite: estimativa nos dias de ordenha e montante do tanque). Painel
 * completo: Etapa 11.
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
  const [partos, setPartos] = useState<PartoPrevisto[]>([])
  const [atividades, setAtividades] = useState<Atividade[]>([])
  const [estoque, setEstoque] = useState<Item[]>([])
  const [diasOrdenha, setDiasOrdenha] = useState<number[]>([0, 1, 2, 3, 4, 5, 6])
  const [montante, setMontante] = useState(0)

  useEffect(() => {
    let ativo = true
    listarAnimais(fazendaId)
      .then((a) => ativo && setAnimais(a))
      .catch(() => undefined)
    proximosPartos(fazendaId, 30)
      .then((p) => ativo && setPartos(p))
      .catch(() => undefined)
    listarAtividades(fazendaId)
      .then((l) => ativo && setAtividades(ordenar(l.filter((a) => ABERTAS.includes(a.status)))))
      .catch(() => undefined)
    obterDiasOrdenha(fazendaId)
      .then((d) => ativo && setDiasOrdenha(d))
      .catch(() => undefined)
    obterMontante(fazendaId)
      .then((m) => ativo && setMontante(m))
      .catch(() => undefined)
    listarItens(fazendaId)
      .then((l) => ativo && setEstoque(l.filter((i) => alerta(i) !== null)))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [fazendaId])

  const ativos = animais.filter((a) => a.situacao === 'na_fazenda')
  const leite = Math.round(estimativa(animais, diasOrdenha))
  const porEstado = (estado: string) => ativos.filter((a) => a.estado === estado).length

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Visão geral</h1>

      {/* Números principais */}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
        <CartaoNumero rotulo="Animais ativos" valor={ativos.length} icone={CabecaBoi} para="/rebanho" />
        <CartaoNumero rotulo="Leite estimado hoje (L)" valor={leite} icone={Milk} para="/leite" />
        <div className="col-span-2 md:col-span-1">
          <CartaoNumero
            rotulo="Leite no tanque (L)"
            valor={Math.round(montante)}
            icone={Droplets}
            para="/leite"
          />
        </div>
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
        <Secao titulo="Atividades pendentes" total={atividades.length} linkPara="/atividades">
          {atividades.length === 0 ? (
            <EstadoVazio icone={CircleCheck} texto="Nenhuma atividade pendente." />
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {atividades.slice(0, 4).map((a) => (
                <li key={a.id}>
                  <CartaoAtividade atividade={a} />
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <Secao titulo="Estoque abaixo do mínimo" total={estoque.length} linkPara="/estoque?ver=alertas">
          {estoque.length === 0 ? (
            <EstadoVazio icone={Package} texto="Nenhum item precisa de reposição." />
          ) : (
            <ul className="grid grid-cols-1 gap-2">
              {estoque.slice(0, 4).map((i) => (
                <li key={i.id}>
                  <CartaoItem item={i} />
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>

      <Secao titulo="Próximos partos (30 dias)" total={partos.length}>
        {partos.length === 0 ? (
          <EstadoVazio icone={Baby} texto="Nenhum parto previsto." />
        ) : (
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {partos.map((p) => {
              const animal = animais.find((a) => a.id === p.animalId)
              if (!animal) return null
              const dias = diasAte(p.previsao)
              return (
                <li key={p.animalId}>
                  <p className="text-muted-foreground mb-1 text-xs font-medium">
                    {dataBR(p.previsao)} ·{' '}
                    {dias < 0
                      ? 'atrasado'
                      : dias === 0
                        ? 'hoje'
                        : dias === 1
                          ? 'amanhã'
                          : 'em ' + dias + ' dias'}
                  </p>
                  <CartaoAnimal animal={animal} />
                </li>
              )
            })}
          </ul>
        )}
      </Secao>
    </div>
  )
}
