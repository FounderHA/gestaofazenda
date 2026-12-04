import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Droplets, Milk, PackageCheck, Plus, SlidersHorizontal, X } from 'lucide-react'
import { Link } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Input } from '@/components/ui/input'
import { Painel } from '@/components/ui/painel'
import { ChartColumn, CirclePlus, List } from 'lucide-react'
import { dataHoraBR } from '@/lib/auditoria'
import {
  DIAS_SEMANA,
  estimativa,
  hojeISO,
  lancar,
  listarLancamentos,
  litrosBR,
  NOME_TIPO_LEITE,
  obterDiasOrdenha,
  obterMontante,
  producaoPorDia,
  type Lancamento,
  type NovoLancamento,
  type TipoLeite,
} from '@/lib/leite'
import { dataBR, listarAnimais, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

type Acao = 'producao' | 'zerar' | 'ajuste' | null

const ICONE: Record<TipoLeite, typeof Milk> = {
  producao: Droplets,
  venda: PackageCheck,
  perda: X,
  ajuste: SlidersHorizontal,
}

export function Leite() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const tanque = sessao.fazendaAtiva!.tanque
  const [montante, setMontante] = useState<number | null>(null)
  const [lancamentos, setLancamentos] = useState<Lancamento[] | null>(null)
  const [animais, setAnimais] = useState<Animal[]>([])
  const [dias, setDias] = useState<number[]>([])
  const [acao, setAcao] = useState<Acao>(null)
  const [erro, setErro] = useState(false)
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao((v) => v + 1), [])

  useEffect(() => {
    let ativo = true
    Promise.all([
      obterMontante(fazendaId),
      listarLancamentos(fazendaId, 60),
      listarAnimais(fazendaId),
      obterDiasOrdenha(fazendaId),
    ])
      .then(([m, l, a, d]) => {
        if (!ativo) return
        setMontante(m)
        setLancamentos(l)
        setAnimais(a)
        setDias(d)
      })
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [fazendaId, versao])

  const porDia = useMemo(() => producaoPorDia(lancamentos ?? []), [lancamentos])
  const hoje = hojeISO()
  const estimadoHoje = Math.round(estimativa(animais, dias))
  const ultimos7 = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date()
      d.setDate(d.getDate() - i)
      return {
        iso: hojeISO(d),
        data: d,
        litros: porDia.get(hojeISO(d)) ?? 0,
        estimado: estimativa(animais, dias, d),
      }
    })
  }, [porDia, animais, dias])
  const maior = Math.max(1, ...ultimos7.map((d) => Math.max(d.litros, d.estimado)))

  if (erro) {
    return (
      <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
        Não foi possível carregar o leite.
      </p>
    )
  }
  if (montante === null || lancamentos === null)
    return <p className="text-muted-foreground text-sm">Carregando…</p>

  return (
    <section className="max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Leite</h1>

      <div className={cn('mt-6 grid grid-cols-2 gap-3', tanque && 'sm:grid-cols-3')}>
        {tanque && (
          <div className="bg-card border-primary col-span-2 rounded-2xl border-2 p-4 sm:col-span-1">
            <p className="text-muted-foreground text-sm font-medium">Montante no tanque</p>
            <p className="mt-1 text-4xl font-bold tabular-nums">{litrosBR(montante)}</p>
          </div>
        )}
        <Numero rotulo="Produção de hoje" valor={litrosBR(porDia.get(hoje) ?? 0)} />
        <Numero
          rotulo="Estimado para hoje"
          valor={dias.includes(new Date().getDay()) ? litrosBR(estimadoHoje) : 'Sem ordenha hoje'}
        />
      </div>

      <Painel icone={CirclePlus} tom="info" titulo="Lançar">
        {acao ? (
          <FormLeite
            acao={acao}
            montante={montante}
            aoFechar={() => setAcao(null)}
            aoSalvar={async (n) => {
              await lancar(fazendaId, n)
              setAcao(null)
              recarregar()
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button className="h-11" onClick={() => setAcao('producao')}>
              <Plus aria-hidden />
              Lançar produção
            </Button>
            {tanque && (
              <Button
                variant="outline"
                className="h-11"
                onClick={() => setAcao('zerar')}
                disabled={montante <= 0}
              >
                <PackageCheck aria-hidden />
                Zerar montante
              </Button>
            )}
            {ehAdmin && (
              <Button variant="outline" className="h-11" onClick={() => setAcao('ajuste')}>
                <SlidersHorizontal aria-hidden />
                Ajuste
              </Button>
            )}
          </div>
        )}
      </Painel>

      <Painel icone={ChartColumn} tom="info" titulo="Últimos 7 dias">
        <ul className="space-y-2">
          {ultimos7.map((d) => (
            <li key={d.iso} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-3 text-sm">
              <span className="text-muted-foreground tabular-nums">
                {DIAS_SEMANA[d.data.getDay()]} {d.iso.slice(8)}/{d.iso.slice(5, 7)}
              </span>
              <span className="bg-muted relative h-6 overflow-hidden rounded-md" aria-hidden>
                {d.estimado > 0 && (
                  <span
                    className="border-foreground/40 absolute inset-y-0 border-r-2 border-dashed"
                    style={{ width: `${(d.estimado / maior) * 100}%` }}
                  />
                )}
                <span
                  className="bg-info absolute inset-y-0 left-0 rounded-md"
                  style={{ width: `${(d.litros / maior) * 100}%` }}
                />
              </span>
              <span className="w-20 text-right font-semibold tabular-nums">
                {d.litros ? litrosBR(d.litros) : '—'}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-muted-foreground mt-2 text-xs">
          Barra = produção lançada; linha tracejada = estimativa (média dos animais nos dias de ordenha).
          {ehAdmin && (
            <>
              {' '}
              Dias de ordenha e médias: em{' '}
              <Link to="/configuracoes" className="underline">
                Configurações
              </Link>{' '}
              e na ficha de cada animal.
            </>
          )}
        </p>
      </Painel>

      <Painel icone={List} titulo="Lançamentos (60 dias)" total={lancamentos.length}>
        {lancamentos.length === 0 ? (
          <EstadoVazio icone={Milk} texto="Nenhum lançamento ainda." />
        ) : (
          <ol className="space-y-2">
            {lancamentos.map((l) => {
              const Icone = ICONE[l.tipo]
              return (
                <li key={l.id} className="bg-card flex gap-3 rounded-xl border p-3">
                  <span className="bg-muted grid size-9 shrink-0 place-items-center rounded-full">
                    <Icone className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-semibold">
                        {NOME_TIPO_LEITE[l.tipo]}
                        <span className="text-muted-foreground font-normal"> · {dataBR(l.data)}</span>
                      </p>
                      <p
                        className={cn(
                          'font-bold tabular-nums',
                          l.litros < 0 ? 'text-alerta' : 'text-sucesso',
                        )}
                      >
                        {l.litros > 0 ? '+' : ''}
                        {litrosBR(l.litros)}
                      </p>
                    </div>
                    {l.obs && <p className="mt-0.5 text-sm whitespace-pre-line">{l.obs}</p>}
                    <p className="text-muted-foreground mt-1 text-xs">
                      {dataHoraBR(l.em)}
                      {l.autor && ` · por ${l.autor}`}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </Painel>
    </section>
  )
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="bg-card rounded-2xl border p-4">
      <p className="text-muted-foreground text-sm font-medium">{rotulo}</p>
      <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{valor}</p>
    </div>
  )
}

function FormLeite({
  acao,
  montante,
  aoFechar,
  aoSalvar,
}: {
  acao: Exclude<Acao, null>
  montante: number
  aoFechar: () => void
  aoSalvar: (n: NovoLancamento) => Promise<void>
}) {
  const [motivo, setMotivo] = useState<'venda' | 'perda'>('venda')
  const [litros, setLitros] = useState(
    acao === 'zerar' ? montante.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : '',
  )
  const [aumentar, setAumentar] = useState(true)
  const [data, setData] = useState(hojeISO())
  const [obs, setObs] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  const titulo =
    acao === 'producao' ? 'Lançar produção' : acao === 'zerar' ? 'Zerar montante' : 'Ajuste do leite'
  const tipo: TipoLeite = acao === 'zerar' ? motivo : acao
  const podeEnviar = litros.trim() !== '' && (acao !== 'ajuste' || obs.trim() !== '')

  return (
    <form
      aria-label={titulo}
      className="bg-card space-y-4 rounded-xl border p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setErro(null)
        setEnviando(true)
        try {
          await aoSalvar({ tipo, litros, aumentar, data: acao === 'producao' ? data : undefined, obs })
        } catch (e) {
          setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
          setEnviando(false)
        }
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{titulo}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>

      {acao === 'zerar' && (
        <Opcoes
          legenda="Motivo"
          nome="motivo"
          opcoes={[
            { valor: 'venda', rotulo: 'Venda' },
            { valor: 'perda', rotulo: 'Perda' },
          ]}
          atual={motivo}
          mudar={(v) => setMotivo(v as 'venda' | 'perda')}
        />
      )}
      {acao === 'ajuste' && (
        <Opcoes
          legenda="O ajuste"
          nome="sentido"
          opcoes={[
            { valor: 'mais', rotulo: 'Aumenta o montante' },
            { valor: 'menos', rotulo: 'Diminui o montante' },
          ]}
          atual={aumentar ? 'mais' : 'menos'}
          mudar={(v) => setAumentar(v === 'mais')}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="leite-litros" rotulo={acao === 'producao' ? 'Total retirado (litros)' : 'Litros'}>
          <Input
            id="leite-litros"
            inputMode="decimal"
            autoFocus
            value={litros}
            onChange={(e) => setLitros(e.target.value)}
          />
        </Campo>
        {acao === 'producao' && (
          <Campo id="leite-data" rotulo="Dia da ordenha">
            <Input
              id="leite-data"
              type="date"
              max={hojeISO()}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
        )}
      </div>
      {acao === 'zerar' && (
        <p className="text-muted-foreground text-sm">
          Já vem com o montante atual ({litrosBR(montante)}). Mude se saiu uma quantidade diferente.
        </p>
      )}

      <Campo id="leite-obs" rotulo={acao === 'ajuste' ? 'Motivo do ajuste' : 'Observação (opcional)'}>
        <Input id="leite-obs" maxLength={500} value={obs} onChange={(e) => setObs(e.target.value)} />
      </Campo>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !podeEnviar}>
          {enviando ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

function Opcoes({
  legenda,
  nome,
  opcoes,
  atual,
  mudar,
}: {
  legenda: string
  nome: string
  opcoes: { valor: string; rotulo: string }[]
  atual: string
  mudar: (v: string) => void
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium">{legenda}</legend>
      <div className="mt-1.5 grid grid-cols-2 gap-2">
        {opcoes.map((o) => (
          <label
            key={o.valor}
            className={cn(
              'has-focus-visible:ring-ring flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm font-medium has-focus-visible:ring-2',
              atual === o.valor ? 'border-primary bg-accent' : 'hover:bg-muted',
            )}
          >
            <input
              type="radio"
              name={nome}
              className="sr-only"
              checked={atual === o.valor}
              onChange={() => mudar(o.valor)}
            />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

function Campo({ id, rotulo, children }: { id: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  )
}
