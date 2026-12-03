import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, CalendarDays, Plus, Save, Trash2, X } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { listarItens, type Item } from '@/lib/estoque'
import {
  agendaDoModelo,
  modeloSugerido,
  novaChave,
  obterProtocolo,
  paraFormulario,
  previaDoFormulario,
  problemaDoModelo,
  rotuloDia,
  salvarProtocolo,
  type DadosProtocolo,
  type PassoForm,
} from '@/lib/reproducao'
import { cn } from '@/lib/utils'

/** Novo modelo (/reproducao/modelos/novo) e edição (/reproducao/modelos/:id). Admin/Master. */
export function FormProtocolo() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const navegar = useNavigate()
  const [dados, setDados] = useState<DadosProtocolo | null>(id ? null : modeloSugerido)
  const [itens, setItens] = useState<Item[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [tentou, setTentou] = useState(false)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    Promise.all([listarItens(fazendaId), id ? obterProtocolo(id) : null])
      .then(([i, p]) => {
        setItens(i)
        if (id) {
          if (p) setDados(paraFormulario(p))
          else setErro('Modelo não encontrado.')
        }
      })
      .catch(() => setErro('Não foi possível carregar os dados.'))
  }, [fazendaId, id])

  if (!dados) {
    return <p className="text-muted-foreground text-sm">{erro ?? 'Carregando…'}</p>
  }

  const mudar = (parcial: Partial<DadosProtocolo>) => setDados((d) => ({ ...d!, ...parcial }))
  const mudarPasso = (chave: string, parcial: Partial<PassoForm>) =>
    setDados((d) => ({
      ...d!,
      passos: d!.passos.map((s) => (s.chave === chave ? { ...s, ...parcial } : s)),
    }))
  const marcarIatf = (chave: string) =>
    setDados((d) => ({ ...d!, passos: d!.passos.map((s) => ({ ...s, ehIatf: s.chave === chave })) }))

  const problema = problemaDoModelo(dados)
  const agenda = agendaDoModelo(previaDoFormulario(dados))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setTentou(true)
    if (problema) return
    setErro(null)
    setSalvando(true)
    try {
      await salvarProtocolo(fazendaId, dados!, id)
      navegar('/reproducao', { replace: true })
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setSalvando(false)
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
      <h1 className="mt-3 text-2xl font-bold tracking-tight">{id ? 'Editar modelo' : 'Novo modelo'}</h1>
      <p className="text-muted-foreground mt-1 text-sm">
        Os dias contam a partir do D0 (dia em que o protocolo começa). Mudar o modelo não altera lotes já
        criados.
      </p>

      <form onSubmit={salvar} className="mt-6 space-y-6" noValidate>
        <Campo id="pr-nome" rotulo="Nome do modelo">
          <Input
            id="pr-nome"
            maxLength={80}
            value={dados.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
          />
        </Campo>

        {/* Passos */}
        <fieldset className="space-y-3">
          <legend className="text-lg font-semibold">Passos</legend>
          {dados.passos.map((s, n) => (
            <CartaoPasso
              key={s.chave}
              passo={s}
              numero={n + 1}
              itens={itens}
              podeRemover={dados.passos.length > 1}
              mudar={(p) => mudarPasso(s.chave, p)}
              marcarIatf={() => marcarIatf(s.chave)}
              remover={() => mudar({ passos: dados.passos.filter((x) => x.chave !== s.chave) })}
            />
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const maior = Math.max(-1, ...dados.passos.map((s) => Number(s.dia) || 0))
              // O novo passo entra antes da IATF, que precisa ser o último.
              const novo: PassoForm = {
                chave: novaChave(),
                dia: String(Math.max(0, maior - 1)),
                nome: '',
                ehIatf: false,
                produtos: [],
              }
              mudar({ passos: [...dados.passos, novo] })
            }}
          >
            <Plus aria-hidden />
            Incluir passo
          </Button>
        </fieldset>

        {/* Depois da IATF */}
        <fieldset className="bg-card space-y-4 rounded-xl border p-4">
          <legend className="px-1 text-lg font-semibold">Depois da IATF</legend>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="accent-marca mt-1 size-5"
              checked={dados.repasse}
              onChange={(e) => mudar({ repasse: e.target.checked })}
            />
            <span>
              <span className="font-medium">Usar repasse com touro</span>
              <span className="text-muted-foreground block text-sm">
                Coloca um touro junto das vacas inseminadas, para emprenhar as que não pegarem na IATF.
              </span>
            </span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {dados.repasse && (
              <Campo id="pr-repasse" rotulo="Touro entra quantos dias depois da IATF?">
                <Input
                  id="pr-repasse"
                  inputMode="numeric"
                  value={dados.diasRepasse}
                  onChange={(e) => mudar({ diasRepasse: e.target.value.replace(/\D/g, '') })}
                />
              </Campo>
            )}
            <Campo
              id="pr-diagnostico"
              rotulo={
                dados.repasse
                  ? 'Tirar o touro e diagnóstico: quantos dias depois da IATF?'
                  : 'Diagnóstico: quantos dias depois da IATF?'
              }
            >
              <Input
                id="pr-diagnostico"
                inputMode="numeric"
                value={dados.diasDiagnostico}
                onChange={(e) => mudar({ diasDiagnostico: e.target.value.replace(/\D/g, '') })}
              />
            </Campo>
          </div>
        </fieldset>

        {/* Prévia da agenda */}
        <div className="bg-sucesso-suave/40 border-sucesso/30 rounded-xl border p-4">
          <h2 className="flex items-center gap-2 font-semibold">
            <CalendarDays className="text-sucesso size-5" aria-hidden />
            Como fica a agenda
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
                <span className="text-sm">{i.rotulo}</span>
              </li>
            ))}
          </ol>
        </div>

        <Campo id="pr-obs" rotulo="Observações (opcional)">
          <textarea
            id="pr-obs"
            maxLength={500}
            rows={3}
            className="bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-base outline-none focus-visible:ring-2"
            value={dados.obs}
            onChange={(e) => mudar({ obs: e.target.value })}
          />
        </Campo>

        {id && (
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              className="accent-marca size-5"
              checked={dados.ativo}
              onChange={(e) => mudar({ ativo: e.target.checked })}
            />
            <span>
              <span className="font-medium">Modelo ativo</span>
              <span className="text-muted-foreground block text-sm">
                Desmarque para não aparecer mais ao criar lotes.
              </span>
            </span>
          </label>
        )}

        {(erro || (tentou && problema)) && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            {erro ?? problema}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={salvando}>
          <Save aria-hidden />
          {salvando ? 'Salvando…' : id ? 'Salvar alterações' : 'Criar modelo'}
        </Button>
      </form>
    </section>
  )
}

function CartaoPasso({
  passo: s,
  numero,
  itens,
  podeRemover,
  mudar,
  marcarIatf,
  remover,
}: {
  passo: PassoForm
  numero: number
  itens: Item[]
  podeRemover: boolean
  mudar: (p: Partial<PassoForm>) => void
  marcarIatf: () => void
  remover: () => void
}) {
  const idBase = `passo-${s.chave}`
  const mudarProduto = (n: number, p: Partial<PassoForm['produtos'][number]>) =>
    mudar({ produtos: s.produtos.map((x, i) => (i === n ? { ...x, ...p } : x)) })

  return (
    <div
      role="group"
      aria-label={`Passo ${numero}`}
      className={cn('bg-card space-y-3 rounded-xl border p-3 sm:p-4', s.ehIatf && 'border-marca/60')}
    >
      {/* No celular: dia e lixeira em cima, "o que fazer" na linha de baixo. */}
      <div className="flex flex-wrap items-end gap-2 sm:flex-nowrap">
        <div className="w-20 shrink-0 space-y-1.5">
          <label htmlFor={`${idBase}-dia`} className="text-sm font-medium">
            Dia
          </label>
          <div className="relative">
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 font-semibold">
              D
            </span>
            <Input
              id={`${idBase}-dia`}
              inputMode="numeric"
              className="pl-7"
              value={s.dia}
              onChange={(e) => mudar({ dia: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            />
          </div>
        </div>
        <div className="order-last min-w-0 basis-full space-y-1.5 sm:order-none sm:flex-1 sm:basis-auto">
          <label htmlFor={`${idBase}-nome`} className="text-sm font-medium">
            O que fazer
          </label>
          <Input
            id={`${idBase}-nome`}
            maxLength={80}
            value={s.nome}
            onChange={(e) => mudar({ nome: e.target.value })}
          />
        </div>
        {podeRemover && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remover passo ${numero}`}
            className="ml-auto"
            onClick={remover}
          >
            <Trash2 aria-hidden />
          </Button>
        )}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="radio"
          name="passo-iatf"
          className="accent-marca size-4"
          checked={s.ehIatf}
          onChange={marcarIatf}
        />
        Este passo é a inseminação (IATF)
      </label>

      {/* Produtos do estoque usados no passo */}
      <div className="space-y-2">
        {s.produtos.length > 0 && (
          <p className="text-sm font-medium">Produtos (saem do estoque, dose por vaca)</p>
        )}
        {s.produtos.map((p, n) => {
          const item = itens.find((i) => i.id === p.itemId)
          return (
            <div key={n} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
              <Select
                aria-label={`Produto ${n + 1}`}
                className="min-w-0 basis-full sm:flex-1 sm:basis-auto"
                value={p.itemId}
                onChange={(e) => mudarProduto(n, { itemId: e.target.value })}
              >
                <option value="">Escolha o produto…</option>
                {itens.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome}
                  </option>
                ))}
              </Select>
              <div className="relative w-32 shrink-0">
                <Input
                  aria-label={`Dose por vaca do produto ${n + 1}`}
                  inputMode="decimal"
                  className={item?.unidade.sigla ? 'pr-10' : undefined}
                  value={p.dose}
                  onChange={(e) => mudarProduto(n, { dose: e.target.value })}
                />
                {item?.unidade.sigla && (
                  <span className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm">
                    {item.unidade.sigla}
                  </span>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remover produto ${n + 1}`}
                className="ml-auto sm:ml-0"
                onClick={() => mudar({ produtos: s.produtos.filter((_, i) => i !== n) })}
              >
                <X aria-hidden />
              </Button>
            </div>
          )
        })}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => mudar({ produtos: [...s.produtos, { itemId: '', dose: '' }] })}
        >
          <Plus aria-hidden />
          Incluir produto
        </Button>
      </div>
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
