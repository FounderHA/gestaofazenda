import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, History } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Select } from '@/components/ui/select'
import { dataHoraBR } from '@/lib/auditoria'
import {
  listarHistorico,
  listarPessoas,
  MODULOS,
  type Entrada,
  type Filtros,
  type Modulo,
  type Pessoa,
} from '@/lib/historico'

const PERIODOS = [
  { dias: 1, rotulo: 'Últimas 24 horas' },
  { dias: 7, rotulo: 'Últimos 7 dias' },
  { dias: 30, rotulo: 'Últimos 30 dias' },
  { dias: 90, rotulo: 'Últimos 90 dias' },
  { dias: 0, rotulo: 'Tudo' },
]

const NOME_MODULO = Object.fromEntries(MODULOS.map((m) => [m.chave, m.rotulo])) as Record<Modulo, string>

/** "Hoje", "Ontem" ou "28/11/2026" (fuso de Brasília). */
function dia(iso: string): string {
  const fmt = (d: Date) => d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })
  const alvo = fmt(new Date(iso))
  const hoje = new Date()
  if (alvo === fmt(hoje)) return 'Hoje'
  hoje.setDate(hoje.getDate() - 1)
  if (alvo === fmt(hoje)) return 'Ontem'
  return alvo
}

/** Histórico (Admin: sua fazenda; Master: também todas as fazendas). */
export function Historico() {
  const sessao = useSessaoLogada()
  const fazenda = sessao.fazendaAtiva!
  const ehMaster = sessao.perfil.isMaster
  const [params, setParams] = useSearchParams()
  const filtros: Filtros = {
    dias: Number(params.get('dias') ?? 7),
    modulo: (params.get('modulo') ?? '') as Modulo | '',
    pessoa: params.get('pessoa') ?? '',
    todas: ehMaster && params.get('todas') === '1',
  }
  const chave = `${fazenda.id}|${filtros.dias}|${filtros.modulo}|${filtros.pessoa}|${filtros.todas}`

  const [pessoas, setPessoas] = useState<Pessoa[] | null>(null)
  const [carga, setCarga] = useState<{
    chave: string
    entradas: Entrada[]
    pagina: number
    temMais: boolean
    erro: boolean
  } | null>(null)
  const [maisCarregando, setMaisCarregando] = useState(false)

  useEffect(() => {
    let ativo = true
    listarPessoas(fazenda.id)
      .then((p) => ativo && setPessoas(p))
      .catch(() => ativo && setPessoas([]))
    return () => {
      ativo = false
    }
  }, [fazenda.id])

  useEffect(() => {
    if (pessoas === null) return
    let ativo = true
    listarHistorico(fazenda.id, pessoas, filtros, 0)
      .then(
        (r) => ativo && setCarga({ chave, entradas: r.entradas, pagina: 0, temMais: r.temMais, erro: false }),
      )
      .catch(() => ativo && setCarga({ chave, entradas: [], pagina: 0, temMais: false, erro: true }))
    return () => {
      ativo = false
    }
    // filtros é derivado de `chave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, pessoas])

  const atual = carga?.chave === chave ? carga : null

  async function carregarMais() {
    if (!atual || !pessoas) return
    setMaisCarregando(true)
    try {
      const r = await listarHistorico(fazenda.id, pessoas, filtros, atual.pagina + 1)
      setCarga({
        ...atual,
        entradas: [...atual.entradas, ...r.entradas],
        pagina: atual.pagina + 1,
        temMais: r.temMais,
      })
    } catch {
      setCarga({ ...atual, erro: true })
    } finally {
      setMaisCarregando(false)
    }
  }

  function mudar(campo: string, valor: string) {
    const novo = new URLSearchParams(params)
    if (valor) novo.set(campo, valor)
    else novo.delete(campo)
    setParams(novo, { replace: true })
  }

  // Agrupa por dia, mantendo a ordem (mais recente primeiro).
  const grupos: { dia: string; itens: Entrada[] }[] = []
  for (const e of atual?.entradas ?? []) {
    const d = dia(e.quando)
    if (grupos.at(-1)?.dia !== d) grupos.push({ dia: d, itens: [] })
    grupos.at(-1)!.itens.push(e)
  }

  return (
    <section className="max-w-3xl">
      <Link
        to="/configuracoes"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Configurações
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight md:text-3xl">Histórico</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Tudo o que foi feito {filtros.todas ? 'em todas as fazendas' : `na ${fazenda.nome}`}. Nada aqui pode
        ser alterado ou apagado.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <Filtro rotulo="Período" id="periodo">
          <Select
            id="periodo"
            value={filtros.dias}
            onChange={(e) => mudar('dias', e.target.value === '7' ? '' : e.target.value)}
          >
            {PERIODOS.map((p) => (
              <option key={p.dias} value={p.dias}>
                {p.rotulo}
              </option>
            ))}
          </Select>
        </Filtro>
        <Filtro rotulo="Assunto" id="modulo">
          <Select id="modulo" value={filtros.modulo} onChange={(e) => mudar('modulo', e.target.value)}>
            <option value="">Todos</option>
            {MODULOS.map((m) => (
              <option key={m.chave} value={m.chave}>
                {m.rotulo}
              </option>
            ))}
          </Select>
        </Filtro>
        <Filtro rotulo="Pessoa" id="pessoa">
          <Select id="pessoa" value={filtros.pessoa} onChange={(e) => mudar('pessoa', e.target.value)}>
            <option value="">Todas</option>
            {(pessoas ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
        </Filtro>
      </div>
      {ehMaster && (
        <label className="mt-3 flex items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            className="size-5"
            checked={filtros.todas}
            onChange={(e) => mudar('todas', e.target.checked ? '1' : '')}
          />
          Ver todas as fazendas
        </label>
      )}

      {atual?.erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          Não foi possível carregar o histórico. Confira a internet e tente de novo.
        </p>
      )}

      <div className="mt-6">
        {!atual ? (
          <p className="text-muted-foreground text-sm">Carregando…</p>
        ) : grupos.length === 0 ? (
          !atual.erro && <EstadoVazio icone={History} texto="Nada registrado com estes filtros." />
        ) : (
          grupos.map((g) => (
            <div key={g.dia} className="mb-6">
              <h2 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wider uppercase">
                {g.dia}
              </h2>
              <ul className="bg-card divide-y rounded-xl border">
                {g.itens.map((e) => (
                  <ItemHistorico key={e.chave} entrada={e} mostrarFazenda={filtros.todas} />
                ))}
              </ul>
            </div>
          ))
        )}
        {atual?.temMais && (
          <Button variant="outline" className="w-full" disabled={maisCarregando} onClick={carregarMais}>
            {maisCarregando ? 'Carregando…' : 'Carregar mais'}
          </Button>
        )}
      </div>
    </section>
  )
}

function ItemHistorico({ entrada: e, mostrarFazenda }: { entrada: Entrada; mostrarFazenda: boolean }) {
  const hora = dataHoraBR(e.quando).split(' às ')[1]
  return (
    <li className="px-4 py-3 text-sm">
      <p>
        <strong className="font-semibold">{e.autor}</strong> {e.texto}
      </p>
      <p className="text-muted-foreground mt-0.5 text-xs">
        {hora} · {NOME_MODULO[e.modulo]}
        {mostrarFazenda && e.fazenda ? ` · ${e.fazenda}` : ''}
      </p>
      {e.nota && <p className="bg-muted mt-2 rounded-md px-2 py-1 text-xs">“{e.nota}”</p>}
      {e.mudancas.length > 0 && (
        <ul className="mt-2 space-y-0.5 text-xs">
          {e.mudancas.map((m) => (
            <li key={m.campo}>
              <span className="text-muted-foreground">{m.campo}:</span>{' '}
              <span className="line-through opacity-70">{m.antes}</span> →{' '}
              <span className="font-medium">{m.depois}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

function Filtro({ rotulo, id, children }: { rotulo: string; id: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
    </div>
  )
}
