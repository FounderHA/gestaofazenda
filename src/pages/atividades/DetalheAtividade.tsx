import { useCallback, useEffect, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCheck,
  CircleDot,
  Hammer,
  Pause,
  Pencil,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { EscolherFotos } from '@/components/atividades/EscolherFotos'
import { FotosRegistro } from '@/components/atividades/FotosRegistro'
import { Button } from '@/components/ui/button'
import { Pilula } from '@/components/ui/pilula'
import { Secao } from '@/components/ui/secao'
import {
  ABERTAS,
  excluirAtividade,
  NOME_PRIORIDADE,
  NOME_STATUS,
  obterAtividade,
  registrar,
  registrarExecucao,
  TOM_PRIORIDADE,
  TOM_STATUS,
  textoPrazo,
  type Atividade,
  type Registro,
  type TipoRegistro,
} from '@/lib/atividades'
import { dataHoraBR } from '@/lib/auditoria'
import { formatarCodigo } from '@/lib/codigo-animal'
import { listarMateriais, textoQuantidade, type Material } from '@/lib/materiais'
import { dataBR } from '@/lib/rebanho'

const REGISTRO: Record<TipoRegistro, { rotulo: string; icone: typeof Check }> = {
  execucao: { rotulo: 'Execução', icone: Hammer },
  pausa: { rotulo: 'Voltou para pendente', icone: Pause },
  conclusao: { rotulo: 'Marcada como concluída', icone: CheckCheck },
  confirmacao: { rotulo: 'Conclusão confirmada', icone: Check },
  recusa: { rotulo: 'Conclusão recusada', icone: Undo2 },
  cancelamento: { rotulo: 'Cancelada', icone: Ban },
}

type Acao = 'execucao' | 'recusa' | 'cancelamento' | null
type Situacao = 'em_andamento' | 'concluida'

const SITUACOES: { valor: Situacao; rotulo: string; dica: string }[] = [
  { valor: 'em_andamento', rotulo: 'Em andamento', dica: 'Ainda falta terminar.' },
  { valor: 'concluida', rotulo: 'Concluída', dica: 'Terminou. Vai para o Administrador confirmar.' },
]

export function DetalheAtividade() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehAdmin = papelAtual(sessao) !== 'operator'
  const navegar = useNavigate()
  const [dados, setDados] = useState<{ atividade: Atividade; registros: Registro[] } | null | undefined>(
    undefined,
  )
  const [materiais, setMateriais] = useState<Material[]>([])
  const [acao, setAcao] = useState<Acao>(null)
  const [texto, setTexto] = useState('')
  const [fotos, setFotos] = useState<File[]>([])
  const [situacao, setSituacao] = useState<Situacao | null>(null)
  const [progresso, setProgresso] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [versao, setVersao] = useState(0)
  const recarregar = useCallback(() => setVersao((v) => v + 1), [])

  useEffect(() => {
    let ativo = true
    Promise.all([obterAtividade(id!), listarMateriais(id!).catch(() => [])])
      .then(([d, m]) => {
        if (!ativo) return
        setDados(d)
        setMateriais(m)
      })
      .catch(() => ativo && setDados(null))
    return () => {
      ativo = false
    }
  }, [id, versao])

  async function executar(tipo: TipoRegistro, obs?: string) {
    setErro(null)
    setEnviando(true)
    try {
      if (tipo === 'execucao') {
        const total = fotos.length
        if (total > 0) setProgresso(`Enviando fotos (0 de ${total})…`)
        const falhas = await registrarExecucao(fazendaId, id!, obs ?? '', fotos, (n) =>
          setProgresso(`Enviando fotos (${n} de ${total})…`),
        )
        if (falhas > 0) {
          alert(
            `A execução foi registrada, mas ${falhas === 1 ? '1 foto não pôde' : `${falhas} fotos não puderam`} ser enviada(s).`,
          )
        }
        if (situacao === 'concluida') {
          try {
            await registrar(fazendaId, id!, 'conclusao')
          } catch (e) {
            // A execução já foi salva: recarrega para não registrar de novo.
            setAcao(null)
            setTexto('')
            setFotos([])
            setSituacao(null)
            recarregar()
            throw new Error(
              `A execução foi registrada, mas não deu para marcar como concluída: ${e instanceof Error ? e.message : 'tente de novo.'}`,
            )
          }
        }
      } else {
        await registrar(fazendaId, id!, tipo, obs)
      }
      setAcao(null)
      setTexto('')
      setFotos([])
      setSituacao(null)
      recarregar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
    } finally {
      setEnviando(false)
      setProgresso(null)
    }
  }

  if (dados === undefined) return <p className="text-muted-foreground text-sm">Carregando…</p>
  if (dados === null) {
    return (
      <div>
        <Voltar />
        <p className="mt-6">Atividade não encontrada (ou sem permissão para ver).</p>
      </div>
    )
  }

  const { atividade: a, registros } = dados
  const aberta = ABERTAS.includes(a.status)
  const prazo = a.prazo ? (aberta ? textoPrazo(a.prazo) : { texto: dataBR(a.prazo), atrasada: false }) : null

  return (
    <article className="max-w-3xl">
      <Voltar />

      <header className="bg-card mt-4 rounded-2xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-xl font-bold">{a.titulo}</h1>
          {ehAdmin && aberta && (
            <Link
              to={`/atividades/${a.id}/editar`}
              className="bg-background hover:bg-muted inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
            >
              <Pencil aria-hidden />
              Editar
            </Link>
          )}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Pilula tom={TOM_STATUS[a.status]}>{NOME_STATUS[a.status]}</Pilula>
          <Pilula tom={TOM_PRIORIDADE[a.prioridade]}>
            Prioridade {NOME_PRIORIDADE[a.prioridade].toLowerCase()}
          </Pilula>
        </div>
        {a.descricao && <p className="mt-3 whitespace-pre-line">{a.descricao}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
          <Dado rotulo="Prazo">
            {prazo ? (
              <span className={prazo.atrasada ? 'text-alerta font-semibold' : undefined}>{prazo.texto}</span>
            ) : (
              '—'
            )}
          </Dado>
          <Dado rotulo="Responsável">{a.responsavel?.nome ?? '—'}</Dado>
          <Dado rotulo="Animal">
            {a.animal ? (
              <Link to={`/rebanho/${a.animal.id}`} className="underline">
                {formatarCodigo(a.animal.codigo)}
                {a.animal.nome ? ` — ${a.animal.nome}` : ''}
              </Link>
            ) : (
              '—'
            )}
          </Dado>
          <Dado rotulo="Criada por">
            {a.criadaPor ?? '—'}
            <span className="text-muted-foreground block">{dataHoraBR(a.criadaEm)}</span>
          </Dado>
        </dl>
        {a.status === 'cancelada' && a.motivoCancelamento && (
          <p className="bg-muted mt-4 rounded-md px-3 py-2 text-sm">
            <strong>Motivo do cancelamento:</strong> {a.motivoCancelamento}
          </p>
        )}
      </header>

      {materiais.length > 0 && (
        <Secao titulo="Materiais necessários" total={materiais.length}>
          <ul className="bg-card divide-y rounded-xl border">
            {materiais.map((m) => {
              const falta = aberta && m.saldo !== null && m.saldo < m.quantidade
              return (
                <li key={m.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{m.nome}</span>
                    {m.saldo !== null && aberta && (
                      <span
                        className={
                          falta ? 'text-alerta text-sm font-medium' : 'text-muted-foreground text-sm'
                        }
                      >
                        No estoque: {textoQuantidade({ quantidade: m.saldo, unidade: m.unidade })}
                        {falta ? ' (não é suficiente)' : ''}
                      </span>
                    )}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">{textoQuantidade(m)}</span>
                </li>
              )
            })}
          </ul>
        </Secao>
      )}

      {aberta && (
        <Secao titulo="O que fazer agora">
          {acao ? (
            <FormTexto
              titulo={
                acao === 'execucao'
                  ? 'Registrar execução'
                  : acao === 'recusa'
                    ? 'Recusar a conclusão'
                    : 'Cancelar a atividade'
              }
              rotulo={acao === 'execucao' ? 'O que foi feito' : 'Motivo'}
              texto={texto}
              mudar={setTexto}
              enviando={enviando}
              erro={erro}
              aoFechar={() => {
                setAcao(null)
                setErro(null)
                setFotos([])
                setSituacao(null)
              }}
              aoEnviar={() => void executar(acao, texto)}
              progresso={progresso}
              pronto={acao !== 'execucao' || situacao !== null}
            >
              {acao === 'execucao' && (
                <>
                  <EscolherFotos arquivos={fotos} mudar={setFotos} desativado={enviando} />
                  <fieldset className="space-y-2">
                    <legend className="mb-1.5 text-sm font-medium">Como ficou a atividade?</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {SITUACOES.map((s) => (
                        <label
                          key={s.valor}
                          className="bg-background has-checked:border-primary has-checked:ring-primary has-focus-visible:ring-ring flex cursor-pointer items-start gap-3 rounded-md border p-3 has-checked:ring-1 has-focus-visible:ring-2"
                        >
                          <input
                            type="radio"
                            name="situacao"
                            className="accent-primary mt-0.5 size-5 shrink-0"
                            checked={situacao === s.valor}
                            onChange={() => setSituacao(s.valor)}
                            disabled={enviando}
                          />
                          <span>
                            <span className="block font-medium">{s.rotulo}</span>
                            <span className="text-muted-foreground block text-sm">{s.dica}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              )}
            </FormTexto>
          ) : (
            <div className="space-y-3">
              {a.status === 'aguardando' && !ehAdmin && (
                <p className="text-muted-foreground text-sm">
                  Aguardando o Administrador confirmar a conclusão.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {(a.status === 'pendente' || a.status === 'em_andamento') && (
                  <Botao icone={Hammer} onClick={() => setAcao('execucao')}>
                    Registrar execução
                  </Botao>
                )}
                {a.status === 'em_andamento' && (
                  <Botao icone={Pause} onClick={() => void executar('pausa')} disabled={enviando}>
                    Voltar para pendente
                  </Botao>
                )}
                {a.status === 'aguardando' && ehAdmin && (
                  <>
                    <Button className="h-10" onClick={() => void executar('confirmacao')} disabled={enviando}>
                      <Check aria-hidden />
                      Confirmar conclusão
                    </Button>
                    <Botao icone={Undo2} onClick={() => setAcao('recusa')}>
                      Recusar
                    </Botao>
                  </>
                )}
                {ehAdmin && (
                  <Botao icone={Ban} onClick={() => setAcao('cancelamento')}>
                    Cancelar atividade
                  </Botao>
                )}
              </div>
              {erro && (
                <p
                  role="alert"
                  className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium"
                >
                  {erro}
                </p>
              )}
            </div>
          )}
        </Secao>
      )}

      <Secao titulo="Histórico" total={registros.length}>
        {registros.length === 0 ? (
          <p className="text-muted-foreground text-sm">Nada registrado ainda.</p>
        ) : (
          <ol className="relative space-y-3 border-l pl-6">
            {registros.map((r) => {
              const { rotulo, icone: Icone } = REGISTRO[r.tipo]
              return (
                <li key={r.id} className="relative">
                  <span className="bg-card absolute top-0.5 -left-[2.1rem] grid size-8 place-items-center rounded-full border">
                    <Icone className="size-4" aria-hidden />
                  </span>
                  <div className="bg-card rounded-xl border p-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <p className="font-semibold">{rotulo}</p>
                      <p className="text-muted-foreground text-sm tabular-nums">{dataHoraBR(r.em)}</p>
                    </div>
                    {r.obs && <p className="mt-1 text-sm whitespace-pre-line">{r.obs}</p>}
                    <FotosRegistro fotos={r.fotos} podeRemover={ehAdmin} aoRemover={recarregar} />
                    {r.autor && <p className="text-muted-foreground mt-1 text-xs">por {r.autor}</p>}
                  </div>
                </li>
              )
            })}
          </ol>
        )}
      </Secao>

      {ehAdmin && (
        <div className="mt-10 border-t pt-4">
          <Button
            variant="ghost"
            size="sm"
            className="text-alerta"
            onClick={async () => {
              if (
                !confirm(
                  'Excluir esta atividade? Ela some das listas, mas fica registrada no histórico do sistema.',
                )
              )
                return
              try {
                await excluirAtividade(a.id)
                navegar('/atividades', { replace: true })
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Não foi possível excluir.')
              }
            }}
          >
            <Trash2 aria-hidden />
            Excluir atividade
          </Button>
        </div>
      )}
    </article>
  )
}

function Voltar() {
  return (
    <Link
      to="/atividades"
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Atividades
    </Link>
  )
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs font-medium">{rotulo}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  )
}

function Botao({
  icone: Icone,
  onClick,
  disabled,
  children,
}: {
  icone: typeof Check
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <Button variant="outline" className="h-10" onClick={onClick} disabled={disabled}>
      <Icone aria-hidden />
      {children}
    </Button>
  )
}

function FormTexto({
  titulo,
  rotulo,
  texto,
  mudar,
  enviando,
  erro,
  aoFechar,
  aoEnviar,
  progresso,
  pronto = true,
  children,
}: {
  titulo: string
  rotulo: string
  texto: string
  mudar: (v: string) => void
  enviando: boolean
  erro: string | null
  aoFechar: () => void
  aoEnviar: () => void
  progresso?: string | null
  /** Falta algo além do texto (ex.: escolher a situação)? */
  pronto?: boolean
  children?: ReactNode
}) {
  return (
    <form
      aria-label={titulo}
      className="bg-card space-y-3 rounded-xl border p-4"
      onSubmit={(e) => {
        e.preventDefault()
        aoEnviar()
      }}
    >
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{titulo}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="space-y-1.5">
        <label htmlFor="registro-texto" className="text-sm font-medium">
          {rotulo}
        </label>
        <textarea
          id="registro-texto"
          rows={3}
          maxLength={2000}
          autoFocus
          value={texto}
          onChange={(e) => mudar(e.target.value)}
          className="bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-base outline-none focus-visible:ring-2"
        />
      </div>
      {children}
      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !texto.trim() || !pronto}>
          <CircleDot aria-hidden />
          {enviando ? (progresso ?? 'Salvando…') : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}
