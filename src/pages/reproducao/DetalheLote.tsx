import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, Check, CircleCheck, LogOut, Plus, X } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { Select } from '@/components/ui/select'
import { formatarCodigo } from '@/lib/codigo-animal'
import { quantidadeBR } from '@/lib/estoque'
import { listarSemen, type Semen } from '@/lib/eventos'
import {
  cancelarLote,
  diaMes,
  diaSemana,
  hojeISO,
  incluirNoLote,
  lancarDiagnostico,
  lancarIatf,
  lancarRepasse,
  NOME_RESULTADO,
  resumoDoLote,
  taxa,
  marcarPassoFeito,
  obterLote,
  podeEntrar,
  situacaoPasso,
  tirarDoLote,
  trocarSemen,
  vacasEmLotesAtivos,
  vacasNoLote,
  type DadosIatf,
  type Lote,
  type PassoLote,
  type ResultadoDiagnostico,
  type VacaLote,
} from '@/lib/lotes'
import { dataBR, listarAnimais, NOME_ESTADO, rotuloAnimal, type Animal } from '@/lib/rebanho'
import { listarInseminadores, rotuloDia, type Inseminador } from '@/lib/reproducao'
import { cn } from '@/lib/utils'

const TOM_ESTADO = { prenha: 'sucesso', inseminada: 'atencao', vazia: 'alerta' } as const
const NOME_STATUS = { ativo: 'Em andamento', encerrado: 'Encerrado', cancelado: 'Cancelado' } as const
const BOTAO: Record<string, string> = {
  passo: 'Marcar como feito',
  iatf: 'Lançar IATF',
  repasse: 'Lançar repasse',
  diagnostico: 'Lançar diagnóstico',
}
const TOM_RESULTADO = { iatf: 'sucesso', touro: 'sucesso', vazia: 'alerta' } as const

/** Tela do lote (/reproducao/lotes/:id): agenda, passos feitos e vacas. */
export function DetalheLote() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const [lote, setLote] = useState<Lote | null | undefined>(undefined)
  const [semens, setSemens] = useState<Semen[]>([])
  const [fazendo, setFazendo] = useState<PassoLote | null>(null)
  const [lancando, setLancando] = useState<PassoLote | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [cancelando, setCancelando] = useState(false)

  const carregar = useCallback(() => {
    Promise.all([obterLote(id!), listarSemen(fazendaId)])
      .then(([l, s]) => {
        setLote(l)
        setSemens(s)
      })
      .catch(() => setErro('Não foi possível carregar o lote.'))
  }, [id, fazendaId])
  useEffect(carregar, [carregar])

  if (lote === undefined) return <p className="text-muted-foreground text-sm">{erro ?? 'Carregando…'}</p>
  if (lote === null) return <p className="text-muted-foreground text-sm">Lote não encontrado.</p>

  const ativo = lote.status === 'ativo'
  const noLote = vacasNoLote(lote)
  const iatfFeita = lote.passos.some((p) => p.tipo === 'iatf' && p.feitoEm)
  const podeMexerVacas = ehAdmin && ativo && !iatfFeita
  const resumo = resumoDoLote(lote.vacas)

  async function acao(f: () => Promise<void>) {
    setErro(null)
    try {
      await f()
      carregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    }
  }

  return (
    <section className="max-w-3xl">
      <Link
        to="/reproducao"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Reprodução
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold tracking-tight">{lote.nome}</h1>
        <Pilula tom={ativo ? 'sucesso' : 'neutro'}>{NOME_STATUS[lote.status]}</Pilula>
      </div>
      <p className="text-muted-foreground mt-1 text-sm">
        {lote.modeloNome} · D0 em {dataBR(lote.inicio)} · {noLote.length}{' '}
        {noLote.length === 1 ? 'vaca' : 'vacas'}
      </p>
      {lote.obs && <p className="mt-2 text-sm">{lote.obs}</p>}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      {lote.status === 'encerrado' && resumo.total > 0 && (
        <div className="bg-sucesso-suave mt-4 rounded-xl p-4">
          <p className="text-sm font-medium">Resultado do diagnóstico</p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-sucesso text-3xl font-bold tabular-nums">
              {taxa({ prenhas: resumo.prenhas, total: resumo.total })}%
            </span>
            <span className="text-sm">
              prenhas ({resumo.prenhas} de {resumo.total})
            </span>
          </p>
          <p className="text-muted-foreground mt-1 text-sm">
            IATF: {resumo.iatf} ({taxa({ prenhas: resumo.iatf, total: resumo.total })}%)
            {lote.repasse ? ` · Touro: ${resumo.touro}` : ''} · Vazias: {resumo.vazias}
          </p>
        </div>
      )}

      {/* Agenda */}
      <h2 className="mt-6 text-lg font-semibold">Agenda</h2>
      <ol className="mt-3 space-y-2">
        {lote.passos.map((p) => (
          <ItemAgenda
            key={p.id}
            passo={p}
            ativo={ativo}
            vacas={noLote.length}
            podeMarcar={ativo && noLote.length > 0 && (p.tipo === 'passo' || p.tipo === 'iatf' || iatfFeita)}
            detalhe={
              p.tipo === 'iatf' && p.feitoEm && lote.inseminador
                ? `Inseminador: ${lote.inseminador}`
                : p.tipo === 'repasse' && p.feitoEm && lote.touro
                  ? `Touro: ${formatarCodigo(lote.touro.codigo)}${lote.touro.nome ? ` — ${lote.touro.nome}` : ''} · ${noLote.filter((v) => v.comTouro).length} vacas`
                  : (p.tipo === 'repasse' || p.tipo === 'diagnostico') && !p.feitoEm && !iatfFeita
                    ? `Lance a IATF antes do ${p.tipo === 'repasse' ? 'repasse' : 'diagnóstico'}.`
                    : p.tipo === 'diagnostico' && p.feitoEm && resumo.total > 0
                      ? `Prenhas: ${resumo.prenhas} de ${resumo.total} (${taxa({ prenhas: resumo.prenhas, total: resumo.total })}%)`
                      : null
            }
            aoMarcar={() => (p.tipo === 'passo' ? setFazendo(p) : setLancando(p))}
          />
        ))}
      </ol>

      {/* Vacas */}
      <h2 className="mt-8 flex items-center gap-2 text-lg font-semibold">
        Vacas
        <Pilula tom="neutro">{noLote.length}</Pilula>
      </h2>
      {!iatfFeita && ativo && (
        <p className="text-muted-foreground mt-1 text-sm">O sêmen pode ser trocado até o dia da IATF.</p>
      )}
      <ul className="mt-3 space-y-2">
        {lote.vacas.map((v) => (
          <ItemVaca
            key={v.id}
            vaca={v}
            semens={semens}
            podeMexer={podeMexerVacas}
            trocar={(s) => acao(() => trocarSemen(v.id, s))}
            tirar={(data, motivo) => acao(() => tirarDoLote(v.id, data, motivo))}
          />
        ))}
      </ul>
      {podeMexerVacas && (
        <IncluirVaca
          fazendaId={fazendaId}
          semens={semens}
          incluir={(animalId, semenId) => acao(() => incluirNoLote(fazendaId, lote.id, animalId, semenId))}
        />
      )}

      {ehAdmin && ativo && (
        <div className="mt-10 border-t pt-4">
          {cancelando ? (
            <div className="bg-alerta-suave space-y-3 rounded-xl p-4">
              <p className="text-alerta font-medium">
                Cancelar o lote? A agenda some do calendário e as vacas ficam livres para outro lote. O que já
                saiu do estoque não volta.
              </p>
              <div className="flex gap-2">
                <Button variant="destructive" onClick={() => acao(() => cancelarLote(lote.id))}>
                  Sim, cancelar lote
                </Button>
                <Button variant="ghost" onClick={() => setCancelando(false)}>
                  Voltar
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="ghost" className="text-alerta" onClick={() => setCancelando(true)}>
              Cancelar lote
            </Button>
          )}
        </div>
      )}

      {lancando?.tipo === 'iatf' && (
        <JanelaIatf
          passo={lancando}
          vacas={noLote}
          semens={semens}
          fazendaId={fazendaId}
          fechar={() => setLancando(null)}
          confirmar={async (d) => {
            await lancarIatf(lancando.id, d)
            setLancando(null)
            carregar()
          }}
        />
      )}
      {lancando?.tipo === 'repasse' && (
        <JanelaRepasse
          passo={lancando}
          vacas={noLote}
          fazendaId={fazendaId}
          fechar={() => setLancando(null)}
          confirmar={async (data, touroId, ids) => {
            await lancarRepasse(lancando.id, data, touroId, ids)
            setLancando(null)
            carregar()
          }}
        />
      )}
      {lancando?.tipo === 'diagnostico' && (
        <JanelaDiagnostico
          passo={lancando}
          vacas={noLote}
          fechar={() => setLancando(null)}
          confirmar={async (data, linhas) => {
            await lancarDiagnostico(lancando.id, data, linhas)
            setLancando(null)
            carregar()
          }}
        />
      )}
      {fazendo && (
        <JanelaFeito
          passo={fazendo}
          vacas={noLote.length}
          fechar={() => setFazendo(null)}
          confirmar={async (data) => {
            await marcarPassoFeito(fazendo.id, data)
            setFazendo(null)
            carregar()
          }}
        />
      )}
    </section>
  )
}

function ItemAgenda({
  passo: p,
  ativo,
  vacas,
  podeMarcar,
  detalhe,
  aoMarcar,
}: {
  passo: PassoLote
  ativo: boolean
  vacas: number
  podeMarcar: boolean
  detalhe: string | null
  aoMarcar: () => void
}) {
  // Lote encerrado ou cancelado: passo não feito não está mais "atrasado".
  const situacao = ativo || p.feitoEm ? situacaoPasso(p) : 'futuro'
  return (
    <li
      className={cn(
        'bg-card rounded-xl border p-3',
        situacao === 'hoje' && 'border-marca/70',
        situacao === 'atrasado' && 'border-alerta/60',
        situacao === 'feito' && 'opacity-80',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'w-12 shrink-0 rounded-md px-1.5 py-0.5 text-center text-sm font-bold tabular-nums',
            p.tipo === 'iatf'
              ? 'bg-marca text-marca-foreground'
              : p.tipo === 'passo'
                ? 'bg-muted'
                : 'bg-info-suave text-info',
          )}
        >
          {rotuloDia(p.dia)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold tabular-nums">
              {diaSemana(p.data)} {diaMes(p.data)}
            </span>
            {situacao === 'hoje' && <Pilula tom="sucesso">Hoje</Pilula>}
            {situacao === 'atrasado' && <Pilula tom="alerta">Atrasado</Pilula>}
          </p>
          <p className="mt-0.5 font-medium">{p.nome}</p>
          {p.produtos.length > 0 && (
            <ul className="text-muted-foreground mt-1 text-sm">
              {p.produtos.map((x) => (
                <li key={x.itemId}>
                  {x.nome}: {quantidadeBR(x.dose)} {x.sigla} × {vacas} = {quantidadeBR(x.dose * vacas)}{' '}
                  {x.sigla}
                </li>
              ))}
            </ul>
          )}
          {p.feitoEm && (
            <p className="text-sucesso mt-1 flex items-center gap-1 text-sm font-medium">
              <CircleCheck className="size-4" aria-hidden />
              Feito em {diaMes(p.feitoEm)}
              {p.feitoPor ? ` por ${p.feitoPor}` : ''}
            </p>
          )}
          {detalhe && <p className="text-muted-foreground mt-0.5 text-sm">{detalhe}</p>}
        </div>
      </div>
      {podeMarcar && !p.feitoEm && (
        <Button
          className="mt-3 w-full sm:w-auto"
          variant={situacao === 'futuro' ? 'outline' : 'default'}
          onClick={aoMarcar}
        >
          <Check aria-hidden />
          {BOTAO[p.tipo]}
        </Button>
      )}
    </li>
  )
}

function ItemVaca({
  vaca: v,
  semens,
  podeMexer,
  trocar,
  tirar,
}: {
  vaca: VacaLote
  semens: Semen[]
  podeMexer: boolean
  trocar: (semenId: string) => void
  tirar: (data: string, motivo: string) => void
}) {
  const [tirando, setTirando] = useState(false)
  const [data, setData] = useState(() => hojeISO())
  const [motivo, setMotivo] = useState('')
  const semen = semens.find((s) => s.id === v.semenId)
  const rotulo = rotuloAnimal(v)

  return (
    <li className={cn('bg-card rounded-xl border px-3 py-2.5', v.saiuEm && 'opacity-60')}>
      <div className="flex items-center gap-3">
        <Link
          to={`/rebanho/${v.animalId}`}
          className="bg-muted shrink-0 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold hover:underline"
        >
          {formatarCodigo(v.codigo)}
        </Link>
        <span className={cn('min-w-0 flex-1 truncate font-medium', v.saiuEm && 'line-through')}>
          {rotulo}
        </span>
        {v.comTouro && !v.saiuEm && !v.diagnostico && <Pilula tom="info">Com o touro</Pilula>}
        {v.diagnostico && !v.saiuEm ? (
          <Pilula tom={TOM_RESULTADO[v.diagnostico]}>{NOME_RESULTADO[v.diagnostico]}</Pilula>
        ) : (
          v.estado && !v.saiuEm && <Pilula tom={TOM_ESTADO[v.estado]}>{NOME_ESTADO[v.estado]}</Pilula>
        )}
        {podeMexer && !v.saiuEm && !tirando && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Tirar ${rotulo} do lote`}
            onClick={() => setTirando(true)}
          >
            <LogOut aria-hidden />
          </Button>
        )}
      </div>
      {v.saiuEm ? (
        <p className="text-muted-foreground mt-1 text-sm">
          Saiu do lote em {diaMes(v.saiuEm)}
          {v.motivo ? ` — ${v.motivo}` : ''}
        </p>
      ) : podeMexer ? (
        <Select
          aria-label={`Sêmen de ${rotulo}`}
          className="mt-2"
          value={v.semenId ?? ''}
          onChange={(e) => trocar(e.target.value)}
        >
          <option value="">Sêmen: não escolhido</option>
          {semens
            .filter((s) => s.saldo > 0 || s.id === v.semenId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.codigo} — {s.touro} ({s.saldo} {s.saldo === 1 ? 'dose' : 'doses'})
              </option>
            ))}
        </Select>
      ) : (
        <p className="text-muted-foreground mt-1 text-sm">
          {v.inseminada ? 'Inseminada na IATF · ' : ''}
          Sêmen: {semen ? `${semen.codigo} — ${semen.touro}` : 'não escolhido'}
        </p>
      )}
      {tirando && (
        <div className="bg-muted/50 mt-3 space-y-3 rounded-lg p-3">
          <p className="text-sm font-medium">Tirar {rotulo} do lote</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo id={`saida-data-${v.id}`} rotulo="Data">
              <Input
                id={`saida-data-${v.id}`}
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </Campo>
            <Campo id={`saida-motivo-${v.id}`} rotulo="Motivo (opcional)">
              <Input
                id={`saida-motivo-${v.id}`}
                maxLength={200}
                placeholder="Ex.: perdeu o implante"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
              />
            </Campo>
          </div>
          <div className="flex gap-2">
            <Button size="sm" disabled={!data} onClick={() => tirar(data, motivo)}>
              Confirmar saída
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setTirando(false)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </li>
  )
}

function IncluirVaca({
  fazendaId,
  semens,
  incluir,
}: {
  fazendaId: string
  semens: Semen[]
  incluir: (animalId: string, semenId: string) => void
}) {
  const [aberto, setAberto] = useState(false)
  const [opcoes, setOpcoes] = useState<Animal[] | null>(null)
  const [animalId, setAnimalId] = useState('')
  const [semenId, setSemenId] = useState('')

  useEffect(() => {
    if (!aberto) return
    Promise.all([listarAnimais(fazendaId), vacasEmLotesAtivos(fazendaId)])
      .then(([a, emLote]) => setOpcoes(a.filter((x) => podeEntrar(x, emLote))))
      .catch(() => setOpcoes([]))
  }, [aberto, fazendaId])

  if (!aberto) {
    return (
      <Button variant="outline" className="mt-3" onClick={() => setAberto(true)}>
        <Plus aria-hidden />
        Incluir vaca
      </Button>
    )
  }
  return (
    <div className="bg-card mt-3 space-y-3 rounded-xl border p-3">
      <div className="flex items-center justify-between">
        <p className="font-medium">Incluir vaca no lote</p>
        <Button variant="ghost" size="icon" aria-label="Fechar" onClick={() => setAberto(false)}>
          <X aria-hidden />
        </Button>
      </div>
      <Select aria-label="Vaca" value={animalId} onChange={(e) => setAnimalId(e.target.value)}>
        <option value="">{opcoes === null ? 'Carregando…' : 'Escolha a vaca'}</option>
        {opcoes?.map((a) => (
          <option key={a.id} value={a.id}>
            {formatarCodigo(a.codigo)} — {rotuloAnimal(a)}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Sêmen da vaca incluída"
        value={semenId}
        onChange={(e) => setSemenId(e.target.value)}
      >
        <option value="">Sêmen: escolher depois</option>
        {semens
          .filter((s) => s.saldo > 0)
          .map((s) => (
            <option key={s.id} value={s.id}>
              {s.codigo} — {s.touro}
            </option>
          ))}
      </Select>
      <Button
        disabled={!animalId}
        onClick={() => {
          incluir(animalId, semenId)
          setAberto(false)
          setAnimalId('')
          setSemenId('')
        }}
      >
        Incluir
      </Button>
    </div>
  )
}

/** Confirma o passo feito e mostra o que vai sair do estoque. */
function JanelaFeito({
  passo,
  vacas,
  fechar,
  confirmar,
}: {
  passo: PassoLote
  vacas: number
  fechar: () => void
  confirmar: (data: string) => Promise<void>
}) {
  const [data, setData] = useState(() => hojeISO())
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [fechar])

  async function enviar() {
    setErro(null)
    setEnviando(true)
    try {
      await confirmar(data)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={fechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-feito"
        className="bg-card w-full max-w-md rounded-2xl border p-4 shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="titulo-feito" className="text-lg font-semibold">
              {rotuloDia(passo.dia)}: marcar como feito
            </h2>
            <p className="text-muted-foreground text-sm">{passo.nome}</p>
          </div>
          <Button size="icon" variant="ghost" aria-label="Fechar" onClick={fechar}>
            <X aria-hidden />
          </Button>
        </div>
        <div className="mt-3">
          <Campo id="feito-data" rotulo="Feito em">
            <Input id="feito-data" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Campo>
        </div>
        {passo.produtos.length > 0 ? (
          <div className="mt-4">
            <p className="text-sm font-medium">
              Sai do estoque ({vacas} {vacas === 1 ? 'vaca' : 'vacas'}):
            </p>
            <ul className="mt-2 divide-y rounded-xl border">
              {passo.produtos.map((x) => (
                <li key={x.itemId} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="min-w-0 font-medium">{x.nome}</span>
                  <span className="bg-atencao-suave text-atencao shrink-0 rounded-lg px-2.5 py-1 font-semibold tabular-nums">
                    {quantidadeBR(x.dose * vacas)} {x.sigla}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-muted-foreground mt-4 text-sm">Este passo não tem produtos do estoque.</p>
        )}
        {erro && (
          <p
            role="alert"
            className="bg-alerta-suave text-alerta mt-3 rounded-md px-3 py-2 text-sm font-medium"
          >
            {erro}
          </p>
        )}
        <Button className="mt-4 w-full" size="lg" disabled={enviando || !data} onClick={enviar}>
          <Check aria-hidden />
          {enviando ? 'Salvando…' : 'Confirmar'}
        </Button>
      </div>
    </div>,
    document.body,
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

/** Moldura dos pop-ups grandes (IATF e repasse): rola por dentro no celular. */
function Janela({
  titulo,
  subtitulo,
  fechar,
  children,
}: {
  titulo: string
  subtitulo: string
  fechar: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [fechar])

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-2 sm:items-center sm:p-4"
      onClick={fechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className="bg-card flex max-h-[92dvh] w-full max-w-lg flex-col rounded-2xl border shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b p-4">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold">{titulo}</h2>
            <p className="text-muted-foreground text-sm">{subtitulo}</p>
          </div>
          <Button size="icon" variant="ghost" aria-label="Fechar" onClick={fechar}>
            <X aria-hidden />
          </Button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}

/** Lançar a IATF: data, inseminador e, para cada vaca, se foi inseminada e com qual sêmen. */
function JanelaIatf({
  passo,
  vacas,
  semens,
  fazendaId,
  fechar,
  confirmar,
}: {
  passo: PassoLote
  vacas: VacaLote[]
  semens: Semen[]
  fazendaId: string
  fechar: () => void
  confirmar: (d: DadosIatf) => Promise<void>
}) {
  const hoje = hojeISO()
  const [data, setData] = useState(passo.data <= hoje ? passo.data : hoje)
  const [inseminadores, setInseminadores] = useState<Inseminador[] | null>(null)
  const [inseminador, setInseminador] = useState('')
  const [linhas, setLinhas] = useState(() =>
    vacas.map((v) => ({ id: v.id, inseminada: true, semenId: v.semenId ?? '' })),
  )
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    listarInseminadores(fazendaId)
      .then(setInseminadores)
      .catch(() => setInseminadores([]))
  }, [fazendaId])

  const marcadas = linhas.filter((l) => l.inseminada)
  const mudar = (id: string, p: Partial<(typeof linhas)[number]>) =>
    setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, ...p } : l)))

  async function enviar() {
    setErro(null)
    setEnviando(true)
    try {
      await confirmar({ data, inseminador, vacas: linhas })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  return (
    <Janela titulo="Lançar IATF" subtitulo={passo.nome} fechar={fechar}>
      <div className="space-y-4 overflow-y-auto p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="iatf-data" rotulo="Data da IATF">
            <Input
              id="iatf-data"
              type="date"
              max={hoje}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo id="iatf-inseminador" rotulo="Inseminador">
            <Select
              id="iatf-inseminador"
              value={inseminador}
              onChange={(e) => setInseminador(e.target.value)}
            >
              <option value="">{inseminadores === null ? 'Carregando…' : 'Não informado'}</option>
              {inseminadores?.map((i) => (
                <option key={i.id} value={i.nome}>
                  {i.nome}
                </option>
              ))}
            </Select>
          </Campo>
        </div>
        <Campo id="iatf-semen-todas" rotulo="Preencher todas com o sêmen">
          <Select
            id="iatf-semen-todas"
            defaultValue=""
            onChange={(e) => {
              const s = e.target.value
              if (s) setLinhas((ls) => ls.map((l) => ({ ...l, semenId: s })))
            }}
          >
            <option value="">Escolha para trocar todas…</option>
            {semens
              .filter((s) => s.saldo > 0)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.codigo} — {s.touro} ({s.saldo} {s.saldo === 1 ? 'dose' : 'doses'})
                </option>
              ))}
          </Select>
        </Campo>

        <div>
          <p className="text-sm font-medium">
            Vacas ({marcadas.length} de {linhas.length} inseminadas)
          </p>
          <p className="text-muted-foreground text-xs">
            Desmarque a vaca que não foi inseminada: ela sai do lote.
          </p>
          <ul className="mt-2 divide-y rounded-xl border">
            {vacas.map((v) => {
              const l = linhas.find((x) => x.id === v.id)!
              const rotulo = rotuloAnimal(v)
              return (
                <li key={v.id} className={cn('px-3 py-2.5', !l.inseminada && 'opacity-60')}>
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="accent-marca size-5 shrink-0"
                      checked={l.inseminada}
                      onChange={(e) => mudar(v.id, { inseminada: e.target.checked })}
                    />
                    <span className="bg-muted shrink-0 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold">
                      {formatarCodigo(v.codigo)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{rotulo}</span>
                  </label>
                  {l.inseminada && (
                    <Select
                      aria-label={`Sêmen de ${rotulo}`}
                      className={cn('mt-2', !l.semenId && 'border-alerta')}
                      value={l.semenId}
                      onChange={(e) => mudar(v.id, { semenId: e.target.value })}
                    >
                      <option value="">Escolha o sêmen…</option>
                      {semens
                        .filter((s) => s.saldo > 0 || s.id === l.semenId)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.codigo} — {s.touro}
                          </option>
                        ))}
                    </Select>
                  )}
                </li>
              )
            })}
          </ul>
        </div>

        {passo.produtos.length > 0 && (
          <p className="text-muted-foreground text-sm">
            Sai do estoque:{' '}
            {passo.produtos
              .map((x) => `${x.nome} ${quantidadeBR(x.dose * marcadas.length)} ${x.sigla}`)
              .join(' · ')}
          </p>
        )}
        <p className="text-muted-foreground text-sm">
          Cada vaca marcada recebe a inseminação no histórico (previsão de parto em 283 dias) e desconta 1
          dose do sêmen.
        </p>
      </div>
      <div className="border-t p-4">
        {erro && (
          <p
            role="alert"
            className="bg-alerta-suave text-alerta mb-3 rounded-md px-3 py-2 text-sm font-medium"
          >
            {erro}
          </p>
        )}
        <Button
          className="w-full"
          size="lg"
          disabled={enviando || !data || marcadas.length === 0}
          onClick={enviar}
        >
          <Check aria-hidden />
          {enviando
            ? 'Salvando…'
            : `Lançar IATF (${marcadas.length} ${marcadas.length === 1 ? 'vaca' : 'vacas'})`}
        </Button>
      </div>
    </Janela>
  )
}

/** Lançar o repasse: touro do Rebanho e as vacas que ficam com ele. */
function JanelaRepasse({
  passo,
  vacas,
  fazendaId,
  fechar,
  confirmar,
}: {
  passo: PassoLote
  vacas: VacaLote[]
  fazendaId: string
  fechar: () => void
  confirmar: (data: string, touroId: string, vacas: string[]) => Promise<void>
}) {
  const hoje = hojeISO()
  const [data, setData] = useState(passo.data <= hoje ? passo.data : hoje)
  const [touros, setTouros] = useState<Animal[] | null>(null)
  const [touroId, setTouroId] = useState('')
  const [escolhidas, setEscolhidas] = useState(() => new Set(vacas.map((v) => v.id)))
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    listarAnimais(fazendaId)
      .then((a) => setTouros(a.filter((x) => x.sexo === 'macho' && x.situacao === 'na_fazenda')))
      .catch(() => setTouros([]))
  }, [fazendaId])

  async function enviar() {
    setErro(null)
    setEnviando(true)
    try {
      await confirmar(data, touroId, [...escolhidas])
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  return (
    <Janela titulo="Lançar repasse" subtitulo="Touro junto das vacas inseminadas" fechar={fechar}>
      <div className="space-y-4 overflow-y-auto p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="rep-data" rotulo="Data em que o touro entrou">
            <Input
              id="rep-data"
              type="date"
              max={hoje}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo id="rep-touro" rotulo="Touro">
            <Select id="rep-touro" value={touroId} onChange={(e) => setTouroId(e.target.value)}>
              <option value="">{touros === null ? 'Carregando…' : 'Escolha o touro'}</option>
              {touros?.map((t) => (
                <option key={t.id} value={t.id}>
                  {formatarCodigo(t.codigo)} — {rotuloAnimal(t)}
                </option>
              ))}
            </Select>
          </Campo>
        </div>
        {touros !== null && touros.length === 0 && (
          <p className="bg-atencao-suave text-atencao rounded-md px-3 py-2 text-sm font-medium">
            Nenhum macho na fazenda cadastrado no Rebanho.
          </p>
        )}
        <div>
          <p className="text-sm font-medium">
            Vacas com o touro ({escolhidas.size} de {vacas.length})
          </p>
          <ul className="mt-2 divide-y rounded-xl border">
            {vacas.map((v) => (
              <li key={v.id} className="px-3 py-2.5">
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="accent-marca size-5 shrink-0"
                    checked={escolhidas.has(v.id)}
                    onChange={(e) =>
                      setEscolhidas((s) => {
                        const n = new Set(s)
                        if (e.target.checked) n.add(v.id)
                        else n.delete(v.id)
                        return n
                      })
                    }
                  />
                  <span className="bg-muted shrink-0 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold">
                    {formatarCodigo(v.codigo)}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{rotuloAnimal(v)}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-muted-foreground text-sm">
          O diagnóstico (e a retirada do touro) já está na agenda do lote.
        </p>
      </div>
      <div className="border-t p-4">
        {erro && (
          <p
            role="alert"
            className="bg-alerta-suave text-alerta mb-3 rounded-md px-3 py-2 text-sm font-medium"
          >
            {erro}
          </p>
        )}
        <Button
          className="w-full"
          size="lg"
          disabled={enviando || !data || !touroId || escolhidas.size === 0}
          onClick={enviar}
        >
          <Check aria-hidden />
          {enviando ? 'Salvando…' : 'Lançar repasse'}
        </Button>
      </div>
    </Janela>
  )
}

const OPCOES_RESULTADO: { v: ResultadoDiagnostico; rotulo: string }[] = [
  { v: 'iatf', rotulo: 'Prenha IATF' },
  { v: 'touro', rotulo: 'Prenha touro' },
  { v: 'vazia', rotulo: 'Vazia' },
]

/** Lançar o diagnóstico: para cada vaca, prenha da IATF, prenha do touro ou vazia. Encerra o lote. */
function JanelaDiagnostico({
  passo,
  vacas,
  fechar,
  confirmar,
}: {
  passo: PassoLote
  vacas: VacaLote[]
  fechar: () => void
  confirmar: (data: string, linhas: { id: string; resultado: ResultadoDiagnostico | '' }[]) => Promise<void>
}) {
  const hoje = hojeISO()
  const [data, setData] = useState(passo.data <= hoje ? passo.data : hoje)
  const [linhas, setLinhas] = useState(() =>
    vacas.map((v) => ({ id: v.id, resultado: '' as ResultadoDiagnostico | '' })),
  )
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  const faltam = linhas.filter((l) => !l.resultado).length
  const prenhas = linhas.filter((l) => l.resultado === 'iatf' || l.resultado === 'touro').length
  const mudar = (id: string, resultado: ResultadoDiagnostico) =>
    setLinhas((ls) => ls.map((l) => (l.id === id ? { ...l, resultado } : l)))

  async function enviar() {
    setErro(null)
    setEnviando(true)
    try {
      await confirmar(data, linhas)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  return (
    <Janela titulo="Lançar diagnóstico" subtitulo={passo.nome} fechar={fechar}>
      <div className="space-y-4 overflow-y-auto p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="diag-data" rotulo="Data do diagnóstico">
            <Input
              id="diag-data"
              type="date"
              max={hoje}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo id="diag-todas" rotulo="Marcar todas como">
            <Select
              id="diag-todas"
              value=""
              onChange={(e) => {
                const r = e.target.value as ResultadoDiagnostico
                if (r) setLinhas((ls) => ls.map((l) => ({ ...l, resultado: r })))
              }}
            >
              <option value="">Escolha…</option>
              <option value="iatf">Prenha da IATF</option>
              <option value="vazia">Vazia</option>
            </Select>
          </Campo>
        </div>

        <div>
          <p className="text-sm font-medium">
            Vacas ({prenhas} de {linhas.length} prenhas)
          </p>
          <p className="text-muted-foreground text-xs">
            &quot;Prenha touro&quot; aparece só para as vacas que ficaram com o touro no repasse.
          </p>
          <ul className="mt-2 divide-y rounded-xl border">
            {vacas.map((v) => {
              const l = linhas.find((x) => x.id === v.id)!
              const rotulo = rotuloAnimal(v)
              return (
                <li key={v.id} className="px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="bg-muted shrink-0 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold">
                      {formatarCodigo(v.codigo)}
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{rotulo}</span>
                    {v.comTouro && <Pilula tom="info">Com o touro</Pilula>}
                  </div>
                  <div role="radiogroup" aria-label={`Resultado de ${rotulo}`} className="mt-2 flex gap-2">
                    {OPCOES_RESULTADO.filter((o) => o.v !== 'touro' || v.comTouro).map((o) => (
                      <label
                        key={o.v}
                        className={cn(
                          'has-focus-visible:ring-ring flex h-10 flex-1 cursor-pointer items-center justify-center rounded-md border px-1 text-center text-sm font-medium has-focus-visible:ring-2',
                          l.resultado === o.v
                            ? o.v === 'vazia'
                              ? 'border-alerta bg-alerta-suave text-alerta'
                              : 'border-sucesso bg-sucesso-suave text-sucesso'
                            : 'hover:bg-muted',
                        )}
                      >
                        <input
                          type="radio"
                          name={`diag-${v.id}`}
                          aria-label={`${o.rotulo}: ${rotulo}`}
                          className="sr-only"
                          checked={l.resultado === o.v}
                          onChange={() => mudar(v.id, o.v)}
                        />
                        {o.rotulo}
                      </label>
                    ))}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
        <p className="text-muted-foreground text-sm">
          Cada vaca recebe o diagnóstico no histórico e o lote é encerrado. Mudanças depois disso (perda da
          prenhez, parto) são lançadas na ficha do animal e ficam ligadas a este lote.
        </p>
      </div>
      <div className="border-t p-4">
        {erro && (
          <p
            role="alert"
            className="bg-alerta-suave text-alerta mb-3 rounded-md px-3 py-2 text-sm font-medium"
          >
            {erro}
          </p>
        )}
        <Button className="w-full" size="lg" disabled={enviando || !data || faltam > 0} onClick={enviar}>
          <Check aria-hidden />
          {enviando
            ? 'Salvando…'
            : faltam > 0
              ? `Falta${faltam === 1 ? '' : 'm'} ${faltam} ${faltam === 1 ? 'vaca' : 'vacas'}`
              : 'Lançar diagnóstico e encerrar o lote'}
        </Button>
      </div>
    </Janela>
  )
}
