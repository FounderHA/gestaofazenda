import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, CalendarDays, Save, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { Select } from '@/components/ui/select'
import { formatarCodigo } from '@/lib/codigo-animal'
import { listarSemen, type Semen } from '@/lib/eventos'
import {
  agendaComDatas,
  criarLote,
  diaMes,
  diaSemana,
  dosesPorSemen,
  hojeISO,
  nomeSugerido,
  podeEntrar,
  vacasEmLotesAtivos,
} from '@/lib/lotes'
import { listarAnimais, NOME_ESTADO, rotuloAnimal, type Animal } from '@/lib/rebanho'
import { listarProtocolos, rotuloDia, type Protocolo } from '@/lib/reproducao'
import { cn } from '@/lib/utils'

const TOM_ESTADO = { prenha: 'sucesso', inseminada: 'atencao', vazia: 'alerta' } as const

/** Novo lote de IATF (/reproducao/lotes/novo). Admin/Master. */
export function FormLote() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const navegar = useNavigate()
  const [modelos, setModelos] = useState<Protocolo[] | null>(null)
  const [animais, setAnimais] = useState<Animal[]>([])
  const [semens, setSemens] = useState<Semen[]>([])
  const [modeloId, setModeloId] = useState('')
  const [inicio, setInicio] = useState(() => hojeISO())
  const [nome, setNome] = useState('')
  const [obs, setObs] = useState('')
  /** Vacas escolhidas: animal → sêmen ('' = ainda não escolhido). */
  const [escolhidas, setEscolhidas] = useState<Map<string, string>>(new Map())
  const [busca, setBusca] = useState('')
  const [semenTodas, setSemenTodas] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    Promise.all([
      listarProtocolos(fazendaId),
      listarAnimais(fazendaId),
      vacasEmLotesAtivos(fazendaId),
      listarSemen(fazendaId),
    ])
      .then(([m, a, emLote, s]) => {
        const ativos = m.filter((x) => x.ativo)
        setModelos(ativos)
        if (ativos.length === 1) setModeloId(ativos[0].id)
        setAnimais(a.filter((x) => podeEntrar(x, emLote)))
        setSemens(s)
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
  }, [fazendaId])

  const modelo = modelos?.find((m) => m.id === modeloId)
  const agenda = modelo && inicio ? agendaComDatas(modelo, inicio) : []
  const termo = busca.trim().toLowerCase()
  const lista = useMemo(
    () =>
      animais.filter(
        (a) =>
          !termo ||
          a.codigo.toLowerCase().includes(termo.replace(/[\s-]/g, '')) ||
          a.nome?.toLowerCase().includes(termo) ||
          a.marcacao?.toLowerCase().includes(termo),
      ),
    [animais, termo],
  )
  const semensComDose = semens.filter((s) => s.saldo > 0)
  const faltaDose = [...dosesPorSemen([...escolhidas.values()].map((semenId) => ({ semenId })))]
    .map(([id, n]) => ({ semen: semens.find((s) => s.id === id), n }))
    .filter((x) => x.semen && x.n > x.semen.saldo)
  const semSemen = [...escolhidas.values()].filter((s) => !s).length

  function alternar(id: string) {
    setEscolhidas((m) => {
      const n = new Map(m)
      if (n.has(id)) n.delete(id)
      else n.set(id, semenTodas)
      return n
    })
  }
  function marcarVazias() {
    setEscolhidas((m) => {
      const n = new Map(m)
      animais.filter((a) => a.estado === 'vazia').forEach((a) => n.has(a.id) || n.set(a.id, semenTodas))
      return n
    })
  }
  function preencherTodas(semenId: string) {
    setSemenTodas(semenId)
    setEscolhidas((m) => new Map([...m.keys()].map((k) => [k, semenId])))
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const id = await criarLote(fazendaId, {
        nome,
        modeloId,
        inicio,
        obs,
        vacas: [...escolhidas].map(([animalId, semenId]) => ({ animalId, semenId })),
      })
      navegar(`/reproducao/lotes/${id}`, { replace: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setSalvando(false)
    }
  }

  if (modelos === null) return <p className="text-muted-foreground text-sm">{erro ?? 'Carregando…'}</p>

  return (
    <section className="max-w-3xl">
      <Link
        to="/reproducao"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Reprodução
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">Novo lote</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Escolha o modelo, o dia do D0 e as vacas. A agenda do lote é montada sozinha.
      </p>

      {modelos.length === 0 ? (
        <p className="bg-atencao-suave text-atencao mt-6 rounded-md px-3 py-2 text-sm font-medium">
          Nenhum modelo de protocolo ativo.{' '}
          <Link to="/reproducao/modelos/novo" className="underline">
            Crie um modelo
          </Link>{' '}
          antes do lote.
        </p>
      ) : (
        <form onSubmit={salvar} className="mt-6 space-y-6" noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo id="lt-modelo" rotulo="Modelo de protocolo">
              <Select id="lt-modelo" value={modeloId} onChange={(e) => setModeloId(e.target.value)}>
                <option value="">Escolha…</option>
                {modelos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </Select>
            </Campo>
            <Campo id="lt-inicio" rotulo="Data do D0 (início)">
              <Input id="lt-inicio" type="date" value={inicio} onChange={(e) => setInicio(e.target.value)} />
            </Campo>
          </div>
          <Campo id="lt-nome" rotulo="Nome do lote (opcional)">
            <Input
              id="lt-nome"
              maxLength={80}
              placeholder={inicio ? nomeSugerido(inicio) : ''}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
            />
          </Campo>

          {agenda.length > 0 && (
            <div className="bg-sucesso-suave/40 border-sucesso/30 rounded-xl border p-4">
              <h2 className="flex items-center gap-2 font-semibold">
                <CalendarDays className="text-sucesso size-5" aria-hidden />
                Agenda do lote
              </h2>
              <ol className="mt-3 space-y-1.5">
                {agenda.map((i, n) => (
                  <li key={n} className="flex items-baseline gap-3">
                    <span
                      className={cn(
                        'w-12 shrink-0 rounded-md px-1.5 py-0.5 text-center text-sm font-bold tabular-nums',
                        i.tipo === 'iatf'
                          ? 'bg-marca text-marca-foreground'
                          : i.tipo === 'passo'
                            ? 'bg-muted'
                            : 'bg-info-suave text-info',
                      )}
                    >
                      {rotuloDia(i.dia)}
                    </span>
                    <span className="w-20 shrink-0 text-sm font-medium tabular-nums">
                      {diaSemana(i.data)} {diaMes(i.data)}
                    </span>
                    <span className="text-sm">{i.rotulo}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Vacas e sêmen */}
          <fieldset className="space-y-3">
            <legend className="flex w-full items-center justify-between gap-2 text-lg font-semibold">
              Vacas
              <Pilula tom={escolhidas.size ? 'sucesso' : 'neutro'}>
                {escolhidas.size} {escolhidas.size === 1 ? 'escolhida' : 'escolhidas'}
              </Pilula>
            </legend>
            <p className="text-muted-foreground text-sm">
              Aparecem as fêmeas na fazenda que não estão prenhas nem em outro lote.
            </p>

            <Campo id="lt-semen-todas" rotulo="Preencher todas com o sêmen">
              <Select id="lt-semen-todas" value={semenTodas} onChange={(e) => preencherTodas(e.target.value)}>
                <option value="">Escolher depois / um por vaca</option>
                {semensComDose.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.codigo} — {s.touro} ({s.saldo} {s.saldo === 1 ? 'dose' : 'doses'})
                  </option>
                ))}
              </Select>
            </Campo>

            <div className="flex flex-wrap gap-2">
              <div className="relative min-w-0 basis-full sm:flex-1 sm:basis-auto">
                <Search
                  className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
                  aria-hidden
                />
                <Input
                  aria-label="Buscar vaca"
                  placeholder="Buscar por código, nome ou número"
                  className="pl-9"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={marcarVazias}>
                Marcar todas as vazias
              </Button>
            </div>

            {animais.length === 0 ? (
              <p className="text-muted-foreground text-sm">Nenhuma vaca disponível para lote.</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {lista.map((a) => {
                  const marcada = escolhidas.has(a.id)
                  return (
                    <li key={a.id} className={cn('px-3 py-2.5', marcada && 'bg-sucesso-suave/30')}>
                      <label className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          className="accent-marca size-5 shrink-0"
                          checked={marcada}
                          onChange={() => alternar(a.id)}
                        />
                        <span className="bg-muted shrink-0 rounded-md px-1.5 py-0.5 font-mono text-sm font-bold">
                          {formatarCodigo(a.codigo)}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-medium">{rotuloAnimal(a)}</span>
                        {a.estado && <Pilula tom={TOM_ESTADO[a.estado]}>{NOME_ESTADO[a.estado]}</Pilula>}
                      </label>
                      {marcada && (
                        <Select
                          aria-label={`Sêmen de ${rotuloAnimal(a)}`}
                          className="mt-2"
                          value={escolhidas.get(a.id)}
                          onChange={(e) => setEscolhidas((m) => new Map(m).set(a.id, e.target.value))}
                        >
                          <option value="">Sêmen: escolher depois</option>
                          {semens
                            .filter((s) => s.saldo > 0 || s.id === escolhidas.get(a.id))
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
                {lista.length === 0 && (
                  <li className="text-muted-foreground px-3 py-2.5 text-sm">Nenhuma vaca encontrada.</li>
                )}
              </ul>
            )}

            {faltaDose.map(({ semen, n }) => (
              <p
                key={semen!.id}
                className="bg-atencao-suave text-atencao rounded-md px-3 py-2 text-sm font-medium"
              >
                Sêmen {semen!.codigo}: {n} vacas para {semen!.saldo} {semen!.saldo === 1 ? 'dose' : 'doses'}{' '}
                no estoque.
              </p>
            ))}
            {escolhidas.size > 0 && semSemen > 0 && (
              <p className="text-muted-foreground text-sm">
                {semSemen} {semSemen === 1 ? 'vaca ainda sem sêmen' : 'vacas ainda sem sêmen'}. Dá para
                escolher depois, na tela do lote, até o dia da IATF.
              </p>
            )}
          </fieldset>

          <Campo id="lt-obs" rotulo="Observações (opcional)">
            <textarea
              id="lt-obs"
              maxLength={500}
              rows={2}
              className="bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-base outline-none focus-visible:ring-2"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
            />
          </Campo>

          {erro && (
            <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
              {erro}
            </p>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full sm:w-auto"
            disabled={salvando || !modeloId || !inicio || escolhidas.size === 0}
          >
            <Save aria-hidden />
            {salvando
              ? 'Criando…'
              : `Criar lote${escolhidas.size ? ` com ${escolhidas.size} ${escolhidas.size === 1 ? 'vaca' : 'vacas'}` : ''}`}
          </Button>
        </form>
      )}
    </section>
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
