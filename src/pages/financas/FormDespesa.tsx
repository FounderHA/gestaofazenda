import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, Save, Trash2 } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import {
  excluirDespesa,
  listarCategorias,
  mesAtual,
  obterDespesa,
  salvarDespesa,
  type Categoria,
  type DadosDespesa,
} from '@/lib/financas'
import { hojeISO } from '@/lib/leite'

/** Nova despesa (/financas/nova) e edição (/financas/:id), com exclusão por motivo. */
export function FormDespesa() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const navegar = useNavigate()
  const mesPedido = params.get('mes')
  const [dados, setDados] = useState<DadosDespesa>(() => ({
    data: hojeISO(),
    competencia: mesPedido && /^\d{4}-\d{2}$/.test(mesPedido) ? mesPedido : mesAtual(),
    descricao: '',
    categoriaId: '',
    valor: '',
  }))
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [carregando, setCarregando] = useState(true)
  const [naoExiste, setNaoExiste] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  const [motivo, setMotivo] = useState('')

  useEffect(() => {
    Promise.all([listarCategorias(), id ? obterDespesa(id) : null])
      .then(([c, atual]) => {
        setCategorias(c)
        if (id && !atual) setNaoExiste(true)
        if (atual)
          setDados({
            data: atual.data,
            competencia: atual.competencia,
            descricao: atual.descricao,
            categoriaId: atual.categoria.id,
            valor: atual.valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }),
          })
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
      .finally(() => setCarregando(false))
  }, [id])

  const mudar = (campo: keyof DadosDespesa, valor: string) => setDados((d) => ({ ...d, [campo]: valor }))
  const voltar = () => navegar(`/financas?mes=${dados.competencia}`, { replace: true })

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setSalvando(true)
    try {
      await salvarDespesa(fazendaId, dados, id)
      voltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setSalvando(false)
    }
  }

  async function excluir() {
    setErro(null)
    setSalvando(true)
    try {
      await excluirDespesa(id!, motivo)
      voltar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir.')
      setSalvando(false)
    }
  }

  if (carregando) return <p className="text-muted-foreground text-sm">Carregando…</p>

  return (
    <section className="max-w-2xl">
      <Link
        to={`/financas?mes=${dados.competencia}`}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Finanças
      </Link>
      <h1 className="mt-3 text-2xl font-bold tracking-tight">{id ? 'Editar despesa' : 'Nova despesa'}</h1>

      {naoExiste ? (
        <p className="text-muted-foreground mt-4 text-sm">Esta despesa não existe ou foi excluída.</p>
      ) : (
        <>
          <form onSubmit={salvar} className="mt-6 space-y-5" noValidate>
            <Campo id="descricao" rotulo="Descrição">
              <Input
                id="descricao"
                maxLength={200}
                placeholder="Ex.: Conta de luz"
                value={dados.descricao}
                onChange={(e) => mudar('descricao', e.target.value)}
              />
            </Campo>
            <div className="grid gap-5 sm:grid-cols-2">
              <Campo id="categoria" rotulo="Categoria">
                <Select
                  id="categoria"
                  value={dados.categoriaId}
                  onChange={(e) => mudar('categoriaId', e.target.value)}
                >
                  <option value="">Escolha…</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </Select>
              </Campo>
              <Campo id="valor" rotulo="Valor (R$)">
                <Input
                  id="valor"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={dados.valor}
                  onChange={(e) => mudar('valor', e.target.value)}
                />
              </Campo>
              <Campo id="data" rotulo="Data do pagamento">
                <Input
                  id="data"
                  type="date"
                  value={dados.data}
                  onChange={(e) => mudar('data', e.target.value)}
                />
              </Campo>
              <Campo id="competencia" rotulo="Mês de competência">
                <Input
                  id="competencia"
                  type="month"
                  value={dados.competencia}
                  onChange={(e) => mudar('competencia', e.target.value)}
                />
              </Campo>
            </div>
            <p className="text-muted-foreground text-sm">
              Competência é o mês a que a despesa se refere (ex.: a conta de luz de outubro paga em novembro
              tem competência outubro).
            </p>

            {erro && (
              <p
                role="alert"
                className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium"
              >
                {erro}
              </p>
            )}

            <Button
              type="submit"
              size="lg"
              className="w-full sm:w-auto"
              disabled={salvando || !dados.descricao.trim() || !dados.categoriaId || !dados.valor.trim()}
            >
              <Save aria-hidden />
              {salvando ? 'Salvando…' : id ? 'Salvar alterações' : 'Lançar despesa'}
            </Button>
          </form>

          {id && (
            <div className="mt-10 border-t pt-4">
              {excluindo ? (
                <div className="space-y-3">
                  <Campo id="motivo" rotulo="Motivo da exclusão">
                    <Input
                      id="motivo"
                      maxLength={500}
                      placeholder="Ex.: Lançada em dobro"
                      value={motivo}
                      onChange={(e) => setMotivo(e.target.value)}
                    />
                  </Campo>
                  <div className="flex gap-2">
                    <Button variant="destructive" disabled={salvando || !motivo.trim()} onClick={excluir}>
                      <Trash2 aria-hidden />
                      Confirmar exclusão
                    </Button>
                    <Button variant="ghost" onClick={() => setExcluindo(false)}>
                      Voltar
                    </Button>
                  </div>
                </div>
              ) : (
                <Button variant="ghost" size="sm" className="text-alerta" onClick={() => setExcluindo(true)}>
                  <Trash2 aria-hidden />
                  Excluir despesa
                </Button>
              )}
            </div>
          )}
        </>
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
