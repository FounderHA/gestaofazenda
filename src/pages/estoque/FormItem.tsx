import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Save } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  listarTipos,
  listarUnidades,
  obterItem,
  quantidadeBR,
  salvarItem,
  type DadosItem,
  type OpcaoLista,
} from '@/lib/estoque'

/** Novo item (/estoque/novo) e edição (/estoque/:id/editar). Só o Master. */
export function FormItem() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const navegar = useNavigate()
  const [dados, setDados] = useState<DadosItem>({
    nome: '',
    tipoId: '',
    unidadeId: '',
    ideal: '',
    minimo: '',
  })
  const [tipos, setTipos] = useState<OpcaoLista[]>([])
  const [unidades, setUnidades] = useState<OpcaoLista[]>([])
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([listarTipos(), listarUnidades(), id ? obterItem(id) : null])
      .then(([t, u, atual]) => {
        setTipos(t)
        setUnidades(u)
        if (atual) {
          const i = atual.item
          setDados({
            nome: i.nome,
            tipoId: i.tipo.id,
            unidadeId: i.unidade.id,
            ideal: i.ideal === null ? '' : quantidadeBR(i.ideal),
            minimo: i.minimo === null ? '' : quantidadeBR(i.minimo),
          })
        }
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
      .finally(() => setCarregando(false))
  }, [id])

  const mudar = (campo: keyof DadosItem, valor: string) => setDados((d) => ({ ...d, [campo]: valor }))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      const destino = await salvarItem(fazendaId, dados, id)
      navegar(`/estoque/${destino}`, { replace: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setSalvando(false)
    }
  }

  if (carregando) return <p className="text-muted-foreground text-sm">Carregando…</p>
  const sigla = unidades.find((u) => u.id === dados.unidadeId)?.sigla

  return (
    <section className="max-w-2xl">
      <Link
        to={id ? `/estoque/${id}` : '/estoque'}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {id ? 'Voltar ao item' : 'Estoque'}
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">{id ? 'Editar item' : 'Novo item'}</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Fazenda <strong className="text-foreground">{sessao.fazendaAtiva!.nome}</strong>. A quantidade é
        calculada pelas movimentações{id ? '' : ' (depois de criar, lance o estoque inicial)'}.
      </p>

      <form onSubmit={salvar} className="mt-6 space-y-5" noValidate>
        <Campo id="nome" rotulo="Nome do item">
          <Input
            id="nome"
            maxLength={120}
            value={dados.nome}
            onChange={(e) => mudar('nome', e.target.value)}
          />
        </Campo>
        <div className="grid gap-5 sm:grid-cols-2">
          <Campo id="tipo" rotulo="Tipo">
            <Select id="tipo" value={dados.tipoId} onChange={(e) => mudar('tipoId', e.target.value)}>
              <option value="">Escolha…</option>
              {tipos.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nome}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo id="unidade" rotulo="Unidade">
            <Select id="unidade" value={dados.unidadeId} onChange={(e) => mudar('unidadeId', e.target.value)}>
              <option value="">Escolha…</option>
              {unidades.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nome}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo id="ideal" rotulo={`Estoque ideal${sigla ? ` (${sigla})` : ''} — opcional`}>
            <Input
              id="ideal"
              inputMode="decimal"
              value={dados.ideal}
              onChange={(e) => mudar('ideal', e.target.value)}
            />
          </Campo>
          <Campo id="minimo" rotulo={`Estoque mínimo${sigla ? ` (${sigla})` : ''} — opcional`}>
            <Input
              id="minimo"
              inputMode="decimal"
              value={dados.minimo}
              onChange={(e) => mudar('minimo', e.target.value)}
            />
          </Campo>
        </div>
        <p className="text-muted-foreground text-sm">
          Quando o saldo chegar no mínimo, o item aparece nos alertas.
        </p>

        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            {erro}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          className="w-full sm:w-auto"
          disabled={salvando || !dados.nome.trim() || !dados.tipoId || !dados.unidadeId}
        >
          <Save aria-hidden />
          {salvando ? 'Salvando…' : id ? 'Salvar alterações' : 'Criar item'}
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
