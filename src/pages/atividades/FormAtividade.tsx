import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  criarAtividade,
  editarAtividade,
  listarPessoas,
  NOME_PRIORIDADE,
  obterAtividade,
  type DadosAtividade,
  type Pessoa,
  type Prioridade,
} from '@/lib/atividades'
import { formatarCodigo } from '@/lib/codigo-animal'
import { listarItens, listarUnidades, type Item, type OpcaoLista } from '@/lib/estoque'
import {
  listarMateriais,
  comRascunho,
  LINHA_VAZIA,
  paraLinha,
  salvarMateriais,
  validarLinhas,
  type LinhaMaterial,
  type Material,
} from '@/lib/materiais'
import { CampoMateriais } from '@/components/atividades/CampoMateriais'
import { listarAnimais, rotuloAnimal, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

const PRIORIDADES: Prioridade[] = ['baixa', 'media', 'alta', 'urgente']

/** Nova atividade (/atividades/nova) e edição (/atividades/:id/editar). */
export function FormAtividade() {
  const { id } = useParams()
  const editando = Boolean(id)
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const navegar = useNavigate()
  const [params] = useSearchParams()

  const [dados, setDados] = useState<DadosAtividade>({
    titulo: '',
    descricao: '',
    prioridade: 'media',
    prazo: '',
    responsavelId: '',
    animalId: params.get('animal') ?? '',
  })
  const [pessoas, setPessoas] = useState<Pessoa[]>([])
  const [animais, setAnimais] = useState<Animal[]>([])
  const [itens, setItens] = useState<Item[]>([])
  const [unidades, setUnidades] = useState<OpcaoLista[]>([])
  const [materiaisAntes, setMateriaisAntes] = useState<Material[]>([])
  const [materiais, setMateriais] = useState<LinhaMaterial[]>([])
  const [rascunho, setRascunho] = useState<LinhaMaterial>(LINHA_VAZIA)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([
      listarPessoas(fazendaId),
      listarAnimais(fazendaId),
      id ? obterAtividade(id) : null,
      listarItens(fazendaId),
      listarUnidades(),
      id ? listarMateriais(id) : [],
    ])
      .then(([p, a, atual, it, un, mat]) => {
        setPessoas(p)
        setAnimais(a.filter((x) => x.situacao === 'na_fazenda'))
        setItens(it)
        setUnidades(un)
        setMateriaisAntes(mat)
        setMateriais(mat.map(paraLinha))
        if (atual) {
          const t = atual.atividade
          setDados({
            titulo: t.titulo,
            descricao: t.descricao ?? '',
            prioridade: t.prioridade,
            prazo: t.prazo ?? '',
            responsavelId: t.responsavel?.id ?? '',
            animalId: t.animal?.id ?? '',
          })
        }
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
      .finally(() => setCarregando(false))
  }, [fazendaId, id])

  const mudar = <K extends keyof DadosAtividade>(campo: K, valor: DadosAtividade[K]) =>
    setDados((d) => ({ ...d, [campo]: valor }))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const todos = comRascunho(materiais, rascunho)
    const problema = validarLinhas(todos)
    if (problema) {
      setErro(problema)
      return
    }
    setSalvando(true)
    let destino = id
    try {
      destino = editando ? id! : await criarAtividade(fazendaId, dados)
      if (editando) await editarAtividade(id!, dados)
      await salvarMateriais(fazendaId, destino, todos, materiaisAntes)
      navegar(`/atividades/${destino}`, { replace: true })
    } catch (e) {
      const mensagem = e instanceof Error ? e.message : 'Não foi possível salvar.'
      if (!editando && destino) {
        // A atividade foi criada; só os materiais falharam.
        alert(`A atividade foi criada, mas os materiais não: ${mensagem}`)
        navegar(`/atividades/${destino}`, { replace: true })
        return
      }
      setErro(mensagem)
      setSalvando(false)
    }
  }

  if (carregando) return <p className="text-muted-foreground text-sm">Carregando…</p>

  return (
    <section className="max-w-2xl">
      <Link
        to={editando ? `/atividades/${id}` : '/atividades'}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {editando ? 'Voltar à atividade' : 'Atividades'}
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">
        {editando ? 'Editar atividade' : 'Nova atividade'}
      </h1>

      <form onSubmit={salvar} className="mt-6 space-y-5" noValidate>
        <Campo id="titulo" rotulo="O que precisa ser feito">
          <Input
            id="titulo"
            maxLength={120}
            value={dados.titulo}
            onChange={(e) => mudar('titulo', e.target.value)}
          />
        </Campo>
        <Campo id="descricao" rotulo="Detalhes (opcional)">
          <textarea
            id="descricao"
            rows={3}
            maxLength={2000}
            value={dados.descricao}
            onChange={(e) => mudar('descricao', e.target.value)}
            className="bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-base outline-none focus-visible:ring-2"
          />
        </Campo>
        <fieldset>
          <legend className="text-sm font-medium">Prioridade</legend>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {PRIORIDADES.map((p) => (
              <label
                key={p}
                className={cn(
                  'has-focus-visible:ring-ring flex h-11 cursor-pointer items-center justify-center rounded-md border text-sm font-medium has-focus-visible:ring-2',
                  dados.prioridade === p ? 'border-primary bg-accent' : 'hover:bg-muted',
                )}
              >
                <input
                  type="radio"
                  name="prioridade"
                  aria-label={NOME_PRIORIDADE[p]}
                  className="sr-only"
                  checked={dados.prioridade === p}
                  onChange={() => mudar('prioridade', p)}
                />
                {NOME_PRIORIDADE[p]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id="prazo" rotulo="Prazo (opcional)">
            <Input
              id="prazo"
              type="date"
              value={dados.prazo}
              onChange={(e) => mudar('prazo', e.target.value)}
            />
          </Campo>
          <Campo id="responsavel" rotulo="Responsável">
            <Select
              id="responsavel"
              value={dados.responsavelId}
              onChange={(e) => mudar('responsavelId', e.target.value)}
            >
              <option value="">Sem responsável</option>
              {pessoas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {p.id === sessao.perfil.id ? ' (eu)' : ''}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo id="animal" rotulo="Animal (opcional)">
            <Select id="animal" value={dados.animalId} onChange={(e) => mudar('animalId', e.target.value)}>
              <option value="">Nenhum</option>
              {animais.map((a) => (
                <option key={a.id} value={a.id}>
                  {formatarCodigo(a.codigo)} — {rotuloAnimal(a)}
                </option>
              ))}
            </Select>
          </Campo>
        </div>

        <CampoMateriais
          linhas={materiais}
          mudar={setMateriais}
          rascunho={rascunho}
          mudarRascunho={setRascunho}
          itens={itens}
          unidades={unidades}
        />

        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            {erro}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={salvando || !dados.titulo.trim()}
        >
          <Save aria-hidden />
          {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Criar atividade'}
        </Button>
      </form>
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
