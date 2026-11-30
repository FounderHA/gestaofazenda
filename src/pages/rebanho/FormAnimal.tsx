import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatarCodigo } from '@/lib/codigo-animal'
import { listarEventos, listarSemen, type Semen } from '@/lib/eventos'
import {
  cadastrarAnimal,
  editarAnimal,
  listarAnimais,
  listarProprietarios,
  listarRacas,
  rotuloAnimal,
  type Animal,
  type DadosAnimal,
  type Opcao,
} from '@/lib/rebanho'
import { cn } from '@/lib/utils'

const VAZIO: DadosAnimal = {
  marcacao: '',
  nome: '',
  sexo: 'femea',
  matriz: false,
  racaId: '',
  proprietarioId: '',
  nascimento: '',
  maeId: '',
  paiId: '',
  paiSemenId: '',
  leite: '',
}

function hojeISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Cadastro (/rebanho/novo) e edição (/rebanho/:id/editar) de animal. */
export function FormAnimal() {
  const { id } = useParams()
  const editando = Boolean(id)
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const isMaster = sessao.perfil.isMaster
  const navegar = useNavigate()
  // Parto: /rebanho/novo?mae=<id> já vem com a mãe escolhida.
  const [params] = useSearchParams()
  const maeDoParto = editando ? null : params.get('mae')

  const [dados, setDados] = useState<DadosAnimal>(VAZIO)
  const [rebanho, setRebanho] = useState<Animal[]>([])
  const [racas, setRacas] = useState<Opcao[]>([])
  const [donos, setDonos] = useState<Opcao[]>([])
  const [semens, setSemens] = useState<Semen[]>([])
  const [sugestao, setSugestao] = useState<string | null>(null)
  const [original, setOriginal] = useState<Animal | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([listarAnimais(fazendaId), listarRacas(), listarProprietarios(), listarSemen(fazendaId)])
      .then(async ([animais, r, p, s]) => {
        setRebanho(animais)
        setRacas(r)
        setDonos(p)
        setSemens(s)
        const maeParto = maeDoParto
          ? animais.find((a) => a.id === maeDoParto && a.sexo === 'femea')
          : undefined
        if (maeParto) {
          const semenId = await semenDaUltimaInseminacao(maeParto.id)
          setSugestao(semenId)
          setDados((d) => ({
            ...d,
            maeId: maeParto.id,
            proprietarioId: maeParto.proprietario?.id ?? '',
            racaId: maeParto.raca?.id ?? '',
            nascimento: hojeISO(),
            paiSemenId: semenId ?? '',
          }))
        }
        const atual = id ? animais.find((a) => a.id === id) : undefined
        if (atual) {
          setOriginal(atual)
          setDados({
            marcacao: atual.marcacao ?? '',
            nome: atual.nome ?? '',
            sexo: atual.sexo,
            matriz: atual.matriz,
            racaId: atual.raca?.id ?? '',
            proprietarioId: atual.proprietario?.id ?? '',
            nascimento: atual.nascimento ?? '',
            maeId: atual.maeId ?? '',
            paiId: atual.paiId ?? '',
            paiSemenId: atual.paiSemen?.id ?? '',
            leite: atual.leite === null ? '' : String(atual.leite).replace('.', ','),
          })
        }
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
      .finally(() => setCarregando(false))
  }, [fazendaId, id, maeDoParto])

  // Possíveis pais: animais ativos do sexo certo (e nunca o próprio animal).
  const maes = useMemo(() => candidatos(rebanho, 'femea', id, dados.maeId), [rebanho, id, dados.maeId])
  const pais = useMemo(() => candidatos(rebanho, 'macho', id, dados.paiId), [rebanho, id, dados.paiId])

  const mae = rebanho.find((a) => a.id === dados.maeId)
  // Bezerro herda o proprietário da mãe; só o Master pode trocar.
  const donoTravado = Boolean(mae?.proprietario) && !isMaster

  function mudar<K extends keyof DadosAnimal>(campo: K, valor: DadosAnimal[K]) {
    setDados((d) => {
      const novo = { ...d, [campo]: valor }
      if (campo === 'maeId') {
        const m = rebanho.find((a) => a.id === valor)
        if (m?.proprietario) novo.proprietarioId = m.proprietario.id
      }
      return novo
    })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const destino = editando ? id! : await cadastrarAnimal(fazendaId, dados)
      if (editando) await editarAnimal(id!, dados)
      navegar(`/rebanho/${destino}`, { replace: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setSalvando(false)
    }
  }

  if (carregando) return <p className="text-muted-foreground text-sm">Carregando…</p>
  if (editando && !original) return <p>Animal não encontrado nesta fazenda.</p>

  return (
    <section className="max-w-2xl">
      <Link
        to={editando ? `/rebanho/${id}` : '/rebanho'}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {editando ? 'Voltar à ficha' : 'Rebanho'}
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">
        {editando ? 'Editar animal' : maeDoParto ? 'Registrar parto' : 'Cadastrar animal'}
      </h1>
      <p className="text-muted-foreground mt-1 text-sm">
        {editando
          ? `Código ${formatarCodigo(original!.codigo)} (não muda).`
          : maeDoParto
            ? 'Cadastre o bezerro. O parto entra no histórico da mãe e ela volta a "Vazia".'
            : 'O Código do Animal é criado automaticamente ao salvar.'}
      </p>

      <form onSubmit={salvar} className="mt-6 space-y-5" noValidate>
        <fieldset>
          <legend className="text-sm font-medium">Sexo</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(['femea', 'macho'] as const).map((s) => (
              <label
                key={s}
                className={cn(
                  'has-focus-visible:ring-ring flex h-12 cursor-pointer items-center justify-center rounded-md border font-medium has-focus-visible:ring-2',
                  dados.sexo === s ? 'border-primary bg-accent' : 'hover:bg-muted',
                )}
              >
                <input
                  type="radio"
                  name="sexo"
                  aria-label={s === 'femea' ? 'Fêmea' : 'Macho'}
                  className="sr-only"
                  checked={dados.sexo === s}
                  onChange={() => mudar('sexo', s)}
                />
                {s === 'femea' ? 'Fêmea' : 'Macho'}
              </label>
            ))}
          </div>
        </fieldset>

        <label className="bg-card has-focus-visible:ring-ring flex cursor-pointer items-start gap-3 rounded-md border p-3 has-focus-visible:ring-2">
          <input
            type="checkbox"
            className="accent-primary mt-0.5 size-5 shrink-0"
            checked={dados.matriz}
            onChange={(e) => mudar('matriz', e.target.checked)}
          />
          <span>
            <span className="block font-medium">Matriz</span>
            <span className="text-muted-foreground block text-sm">
              Animal usado na reprodução. Vale para fêmea e macho.
            </span>
          </span>
        </label>

        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id="marcacao" rotulo="Número de marcação" dica="Opcional. Único na fazenda.">
            <Input
              id="marcacao"
              maxLength={30}
              value={dados.marcacao}
              onChange={(e) => mudar('marcacao', e.target.value)}
            />
          </Campo>
          <Campo id="nome" rotulo="Nome ou apelido" dica="Opcional.">
            <Input
              id="nome"
              maxLength={80}
              value={dados.nome}
              onChange={(e) => mudar('nome', e.target.value)}
            />
          </Campo>
          <Campo id="raca" rotulo="Raça">
            <Select id="raca" value={dados.racaId} onChange={(e) => mudar('racaId', e.target.value)}>
              <option value="">Não informada</option>
              {racas.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nome}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo id="nascimento" rotulo="Data de nascimento">
            <Input
              id="nascimento"
              type="date"
              max={hojeISO()}
              value={dados.nascimento}
              onChange={(e) => mudar('nascimento', e.target.value)}
            />
          </Campo>
          <Campo id="mae" rotulo="Mãe">
            <Select id="mae" value={dados.maeId} onChange={(e) => mudar('maeId', e.target.value)}>
              <option value="">Desconhecida</option>
              {maes.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatarCodigo(a.codigo)} — {rotuloAnimal(a)}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo
            id="pai"
            rotulo="Pai"
            dica={
              sugestao && dados.paiSemenId === sugestao
                ? 'Sugerido pelo sêmen da última inseminação da mãe.'
                : undefined
            }
          >
            <Select
              id="pai"
              value={dados.paiSemenId ? `s:${dados.paiSemenId}` : dados.paiId ? `a:${dados.paiId}` : ''}
              onChange={(e) => {
                const [tipo, valor = ''] = e.target.value.split(':')
                setDados((d) => ({
                  ...d,
                  paiId: tipo === 'a' ? valor : '',
                  paiSemenId: tipo === 's' ? valor : '',
                }))
              }}
            >
              <option value="">Desconhecido</option>
              {pais.length > 0 && (
                <optgroup label="Touros da fazenda">
                  {pais.map((a) => (
                    <option key={a.id} value={`a:${a.id}`}>
                      {formatarCodigo(a.codigo)} — {rotuloAnimal(a)}
                    </option>
                  ))}
                </optgroup>
              )}
              {semens.length > 0 && (
                <optgroup label="Sêmen">
                  {semens.map((s) => (
                    <option key={s.id} value={`s:${s.id}`}>
                      {s.codigo} — {s.touro}
                    </option>
                  ))}
                </optgroup>
              )}
            </Select>
          </Campo>
          <Campo
            id="dono"
            rotulo="Proprietário"
            dica={donoTravado ? 'Herdado da mãe. Só o Master pode trocar.' : undefined}
          >
            <Select
              id="dono"
              value={dados.proprietarioId}
              disabled={donoTravado}
              onChange={(e) => mudar('proprietarioId', e.target.value)}
            >
              <option value="">Não informado</option>
              {donos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </Select>
          </Campo>
          {dados.sexo === 'femea' && (
            <Campo id="leite" rotulo="Média de leite (L/dia)" dica="Opcional.">
              <Input
                id="leite"
                inputMode="decimal"
                placeholder="Ex.: 18,5"
                value={dados.leite}
                onChange={(e) => mudar('leite', e.target.value.replace(/[^0-9.,]/g, ''))}
              />
            </Campo>
          )}
        </div>

        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            {erro}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={salvando}>
          <Save aria-hidden />
          {salvando
            ? 'Salvando…'
            : editando
              ? 'Salvar alterações'
              : maeDoParto
                ? 'Registrar parto'
                : 'Cadastrar animal'}
        </Button>
      </form>
    </section>
  )
}

/** Sêmen usado na inseminação mais recente da fêmea (para sugerir o pai). */
async function semenDaUltimaInseminacao(maeId: string): Promise<string | null> {
  try {
    const eventos = await listarEventos(maeId)
    return eventos.find((e) => e.tipo === 'inseminacao')?.semen?.id ?? null
  } catch {
    return null
  }
}

function candidatos(rebanho: Animal[], sexo: 'femea' | 'macho', proprio: string | undefined, atual: string) {
  return rebanho
    .filter((a) => a.sexo === sexo && a.id !== proprio && (a.situacao === 'na_fazenda' || a.id === atual))
    .sort((a, b) => rotuloAnimal(a).localeCompare(rotuloAnimal(b), 'pt-BR'))
}

function Campo({
  id,
  rotulo,
  dica,
  children,
}: {
  id: string
  rotulo: string
  dica?: string
  children: ReactNode
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {rotulo}
      </label>
      {children}
      {dica && <p className="text-muted-foreground text-xs">{dica}</p>}
    </div>
  )
}
