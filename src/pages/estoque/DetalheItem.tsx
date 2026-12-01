import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowUpFromLine,
  Camera,
  PackagePlus,
  Pencil,
  SlidersHorizontal,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { Painel } from '@/components/ui/painel'
import { ArrowLeftRight, History } from 'lucide-react'
import { Select } from '@/components/ui/select'
import { dataHoraBR } from '@/lib/auditoria'
import {
  alerta,
  excluirItem,
  listarFornecedores,
  NOME_MOVIMENTO,
  obterItem,
  quantidadeBR,
  registrarMovimento,
  type DadosMovimento,
  type Fornecedor,
  type Item,
  type Movimento,
  type TipoMovimento,
} from '@/lib/estoque'
import { dinheiro } from '@/lib/eventos'
import { dataBR } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

const ICONE: Record<TipoMovimento, typeof Pencil> = {
  inicial: PackagePlus,
  entrada: ArrowDownToLine,
  saida: ArrowUpFromLine,
  ajuste: SlidersHorizontal,
}

const hoje = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function DetalheItem() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const papel = papelAtual(sessao)
  const ehAdmin = papel !== 'operator'
  const ehMaster = papel === 'master'
  const navegar = useNavigate()
  const [dados, setDados] = useState<{ item: Item; movimentos: Movimento[] } | null | undefined>(undefined)
  const [acao, setAcao] = useState<TipoMovimento | null>(null)
  const [nota, setNota] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao((v) => v + 1), [])

  useEffect(() => {
    let ativo = true
    obterItem(id!)
      .then((d) => ativo && setDados(d))
      .catch(() => ativo && setDados(null))
    return () => {
      ativo = false
    }
  }, [id, versao])

  if (dados === undefined) return <p className="text-muted-foreground text-sm">Carregando…</p>
  if (dados === null) {
    return (
      <div>
        <Voltar />
        <p className="mt-6">Item não encontrado.</p>
      </div>
    )
  }

  const { item: i, movimentos } = dados
  const a = alerta(i)
  const semMovimentos = movimentos.length === 0

  return (
    <article className="max-w-3xl">
      <Voltar />

      <header className="bg-card mt-4 rounded-2xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold">{i.nome}</h1>
            <p className="text-muted-foreground text-sm">
              {i.tipo.nome} · {i.unidade.nome}
            </p>
          </div>
          {ehMaster && (
            <Link
              to={`/estoque/${i.id}/editar`}
              className="bg-background hover:bg-muted inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
            >
              <Pencil aria-hidden />
              Editar
            </Link>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-x-8 gap-y-3">
          <div>
            <p className="text-muted-foreground text-xs font-medium">Quantidade atual</p>
            <p className={cn('text-3xl font-bold tabular-nums', a && 'text-alerta')}>
              {quantidadeBR(i.saldo)} <span className="text-base font-medium">{i.unidade.sigla}</span>
            </p>
          </div>
          <Dado rotulo="Mínimo">
            {i.minimo === null ? '—' : `${quantidadeBR(i.minimo)} ${i.unidade.sigla}`}
          </Dado>
          <Dado rotulo="Ideal">{i.ideal === null ? '—' : `${quantidadeBR(i.ideal)} ${i.unidade.sigla}`}</Dado>
          {ehAdmin && (
            <Dado rotulo="Último custo">
              {i.custo === null ? '—' : `${dinheiro(i.custo)} / ${i.unidade.sigla}`}
            </Dado>
          )}
        </div>
        {a && (
          <Pilula tom="alerta" className="mt-3">
            <TriangleAlert className="size-3" aria-hidden />
            {a === 'negativo'
              ? 'Saldo negativo — confira as entradas ou faça um ajuste'
              : 'Abaixo do mínimo — hora de comprar'}
          </Pilula>
        )}
      </header>

      <Painel icone={ArrowLeftRight} tom="info" titulo="Movimentar">
        {acao ? (
          <FormMovimento
            tipo={acao}
            item={i}
            aoFechar={() => setAcao(null)}
            aoSalvar={async (d) => {
              await registrarMovimento(fazendaId, i.id, d)
              setAcao(null)
              recarregar()
            }}
          />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button className="h-10" onClick={() => setAcao('saida')}>
              <ArrowUpFromLine aria-hidden />
              Registrar saída
            </Button>
            {ehAdmin && (
              <>
                {semMovimentos && (
                  <Button variant="outline" className="h-10" onClick={() => setAcao('inicial')}>
                    <PackagePlus aria-hidden />
                    Estoque inicial
                  </Button>
                )}
                <Button variant="outline" className="h-10" onClick={() => setAcao('entrada')}>
                  <ArrowDownToLine aria-hidden />
                  Entrada (compra)
                </Button>
                <Button variant="outline" className="h-10" onClick={() => setAcao('ajuste')}>
                  <SlidersHorizontal aria-hidden />
                  Ajuste
                </Button>
              </>
            )}
          </div>
        )}
      </Painel>

      <Painel icone={History} titulo="Movimentações" total={movimentos.length}>
        {semMovimentos ? (
          <p className="text-muted-foreground text-sm">
            Nada lançado ainda.{ehAdmin ? ' Comece pelo estoque inicial.' : ''}
          </p>
        ) : (
          <ol className="space-y-2">
            {movimentos.map((m) => {
              const Icone = ICONE[m.tipo]
              return (
                <li key={m.id} className="bg-card flex gap-3 rounded-xl border p-3">
                  <span className="bg-muted grid size-9 shrink-0 place-items-center rounded-full">
                    <Icone className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-semibold">{NOME_MOVIMENTO[m.tipo]}</p>
                      <p
                        className={cn(
                          'font-bold tabular-nums',
                          m.quantidade < 0 ? 'text-alerta' : 'text-sucesso',
                        )}
                      >
                        {m.quantidade > 0 ? '+' : ''}
                        {quantidadeBR(m.quantidade)} {i.unidade.sigla}
                      </p>
                    </div>
                    <div className="text-muted-foreground mt-0.5 space-y-0.5 text-sm">
                      {ehAdmin && m.custo !== null && (
                        <p>
                          Custo: {dinheiro(m.custo)} / {i.unidade.sigla}
                        </p>
                      )}
                      {m.dataCompra && <p>Compra em {dataBR(m.dataCompra)}</p>}
                      {m.fornecedor && <p>Fornecedor: {m.fornecedor}</p>}
                      {m.notaNumero && <p>Nota fiscal: {m.notaNumero}</p>}
                      {m.obs && <p className="text-foreground whitespace-pre-line">{m.obs}</p>}
                    </div>
                    {m.notaMini && m.notaUrl && (
                      <button
                        type="button"
                        onClick={() => setNota(m.notaUrl)}
                        className="mt-2 block size-16 overflow-hidden rounded-lg border"
                        aria-label="Ver foto da nota fiscal"
                      >
                        <img src={m.notaMini} alt="" className="size-full object-cover" />
                      </button>
                    )}
                    <p className="text-muted-foreground mt-1 text-xs">
                      {dataHoraBR(m.em)}
                      {m.autor && ` · por ${m.autor}`}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </Painel>

      {ehMaster && (
        <div className="mt-10 border-t pt-4">
          {erro && <p className="text-alerta mb-2 text-sm">{erro}</p>}
          <Button
            variant="ghost"
            size="sm"
            className="text-alerta"
            onClick={async () => {
              if (
                !confirm('Excluir este item? Ele some das listas, mas as movimentações ficam no histórico.')
              )
                return
              try {
                await excluirItem(i.id)
                navegar('/estoque', { replace: true })
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Não foi possível excluir.')
              }
            }}
          >
            <Trash2 aria-hidden />
            Excluir item
          </Button>
        </div>
      )}

      {nota && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Nota fiscal"
          className="fixed inset-0 z-50 flex flex-col bg-black/90 p-4"
          onClick={() => setNota(null)}
        >
          <div className="flex justify-end">
            <Button
              size="icon"
              variant="ghost"
              className="text-white hover:bg-white/15"
              aria-label="Fechar"
              onClick={() => setNota(null)}
            >
              <X aria-hidden />
            </Button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center pt-4">
            <img
              src={nota}
              alt="Foto da nota fiscal"
              className="max-h-full max-w-full rounded-lg object-contain"
            />
          </div>
        </div>
      )}
    </article>
  )
}

function FormMovimento({
  tipo,
  item,
  aoFechar,
  aoSalvar,
}: {
  tipo: TipoMovimento
  item: Item
  aoFechar: () => void
  aoSalvar: (d: DadosMovimento) => Promise<void>
}) {
  const [d, setD] = useState<DadosMovimento>({
    tipo,
    quantidade: '',
    aumentar: false,
    custo: '',
    dataCompra: hoje(),
    fornecedorId: '',
    notaNumero: '',
    notaFoto: null,
    obs: '',
  })
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([])
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const mudar = <K extends keyof DadosMovimento>(k: K, v: DadosMovimento[K]) =>
    setD((x) => ({ ...x, [k]: v }))

  useEffect(() => {
    if (tipo === 'entrada')
      listarFornecedores()
        .then(setFornecedores)
        .catch(() => setFornecedores([]))
  }, [tipo])

  const titulo = {
    inicial: 'Estoque inicial',
    entrada: 'Entrada (compra)',
    saida: 'Registrar saída',
    ajuste: 'Ajuste de estoque',
  }[tipo]
  const podeEnviar =
    d.quantidade.trim() !== '' &&
    (tipo !== 'entrada' || (d.custo?.trim() && d.dataCompra)) &&
    (tipo !== 'ajuste' || d.obs?.trim())

  return (
    <form
      aria-label={titulo}
      className="bg-card space-y-4 rounded-xl border p-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setErro(null)
        setEnviando(true)
        try {
          await aoSalvar(d)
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

      {tipo === 'ajuste' && (
        <fieldset>
          <legend className="text-sm font-medium">O ajuste</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {[
              { v: true, r: 'Aumenta o saldo' },
              { v: false, r: 'Diminui o saldo' },
            ].map((o) => (
              <label
                key={o.r}
                className={cn(
                  'has-focus-visible:ring-ring flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm font-medium has-focus-visible:ring-2',
                  d.aumentar === o.v ? 'border-primary bg-accent' : 'hover:bg-muted',
                )}
              >
                <input
                  type="radio"
                  name="sentido"
                  className="sr-only"
                  checked={d.aumentar === o.v}
                  onChange={() => mudar('aumentar', o.v)}
                />
                {o.r}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="mov-qtd" rotulo={`Quantidade (${item.unidade.sigla})`}>
          <Input
            id="mov-qtd"
            inputMode="decimal"
            autoFocus
            value={d.quantidade}
            onChange={(e) => mudar('quantidade', e.target.value)}
          />
        </Campo>
        {(tipo === 'entrada' || tipo === 'inicial') && (
          <Campo
            id="mov-custo"
            rotulo={`Custo por ${item.unidade.sigla} (R$)${tipo === 'inicial' ? ' — opcional' : ''}`}
          >
            <Input
              id="mov-custo"
              inputMode="decimal"
              value={d.custo}
              onChange={(e) => mudar('custo', e.target.value)}
            />
          </Campo>
        )}
        {tipo === 'entrada' && (
          <>
            <Campo id="mov-data" rotulo="Data da compra">
              <Input
                id="mov-data"
                type="date"
                value={d.dataCompra}
                onChange={(e) => mudar('dataCompra', e.target.value)}
              />
            </Campo>
            <Campo id="mov-fornecedor" rotulo="Fornecedor (opcional)">
              <Select
                id="mov-fornecedor"
                value={d.fornecedorId}
                onChange={(e) => mudar('fornecedorId', e.target.value)}
              >
                <option value="">—</option>
                {fornecedores.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nome}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo id="mov-nf" rotulo="Número da nota (opcional)">
              <Input
                id="mov-nf"
                maxLength={60}
                value={d.notaNumero}
                onChange={(e) => mudar('notaNumero', e.target.value)}
              />
            </Campo>
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Foto da nota (opcional)</span>
              <input
                id="mov-foto"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => mudar('notaFoto', e.target.files?.[0] ?? null)}
              />
              <label
                htmlFor="mov-foto"
                className="bg-background hover:bg-muted flex h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
              >
                <Camera aria-hidden />
                <span className="truncate">{d.notaFoto ? d.notaFoto.name : 'Tirar ou escolher foto'}</span>
              </label>
            </div>
          </>
        )}
      </div>

      <Campo
        id="mov-obs"
        rotulo={
          tipo === 'ajuste'
            ? 'Motivo do ajuste'
            : tipo === 'saida'
              ? 'Para quê (opcional)'
              : 'Observação (opcional)'
        }
      >
        <Input id="mov-obs" maxLength={500} value={d.obs} onChange={(e) => mudar('obs', e.target.value)} />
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

function Voltar() {
  return (
    <Link
      to="/estoque"
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Estoque
    </Link>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-muted-foreground text-xs font-medium">{rotulo}</p>
      <p className="mt-0.5 font-medium tabular-nums">{children}</p>
    </div>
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
