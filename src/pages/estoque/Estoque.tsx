import { useEffect, useMemo, useState } from 'react'
import { ChevronRight, Package, Plus, Search, TriangleAlert } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { alerta, listarItens, quantidadeBR, type Item } from '@/lib/estoque'
import { cn } from '@/lib/utils'

/** Lista dos itens de estoque da fazenda, com filtro por tipo e alertas. */
export function Estoque() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const ehMaster = papelAtual(sessao) === 'master'
  const [itens, setItens] = useState<Item[] | null>(null)
  const [erro, setErro] = useState(false)
  const [busca, setBusca] = useState('')
  const [params, setParams] = useSearchParams()
  const filtro = params.get('ver') ?? 'todos'

  useEffect(() => {
    let ativo = true
    listarItens(fazendaId)
      .then((l) => ativo && setItens(l))
      .catch(() => ativo && setErro(true))
    return () => {
      ativo = false
    }
  }, [fazendaId])

  const tipos = useMemo(() => [...new Set((itens ?? []).map((i) => i.tipo.nome))].sort(), [itens])
  const comAlerta = useMemo(() => (itens ?? []).filter((i) => alerta(i) !== null), [itens])
  const filtros = [
    { chave: 'todos', rotulo: 'Todos', total: itens?.length ?? 0 },
    { chave: 'alertas', rotulo: 'Alertas', total: comAlerta.length },
    ...tipos.map((t) => ({
      chave: t,
      rotulo: t,
      total: (itens ?? []).filter((i) => i.tipo.nome === t).length,
    })),
  ]

  const visiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase('pt-BR')
    return (itens ?? []).filter(
      (i) =>
        (filtro === 'todos' || (filtro === 'alertas' ? alerta(i) !== null : i.tipo.nome === filtro)) &&
        (!termo || i.nome.toLocaleLowerCase('pt-BR').includes(termo)),
    )
  }, [itens, filtro, busca])

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Estoque</h1>
        {ehMaster && (
          <Link
            to="/estoque/novo"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-medium [&_svg]:size-4"
          >
            <Plus aria-hidden />
            Novo item
          </Link>
        )}
      </div>

      <div className="relative mt-5">
        <Search
          className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden
        />
        <Input
          type="search"
          aria-label="Buscar item"
          placeholder="Buscar item"
          className="pl-9"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
      </div>

      <div className="mt-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Filtro do estoque">
        {filtros.map((f) => (
          <button
            key={f.chave}
            type="button"
            role="tab"
            aria-selected={filtro === f.chave}
            onClick={() => setParams(f.chave === 'todos' ? {} : { ver: f.chave }, { replace: true })}
            className={cn(
              'inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors',
              filtro === f.chave ? 'border-primary bg-primary text-primary-foreground' : 'hover:bg-muted',
            )}
          >
            {f.rotulo}
            <span
              className={cn(
                'rounded-full px-1.5 text-xs tabular-nums',
                filtro === f.chave
                  ? 'bg-primary-foreground/20'
                  : f.chave === 'alertas' && f.total
                    ? 'bg-alerta-suave text-alerta'
                    : 'bg-muted',
              )}
            >
              {f.total}
            </span>
          </button>
        ))}
      </div>

      <div className="mt-5">
        {erro && (
          <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
            Não foi possível carregar o estoque.
          </p>
        )}
        {!erro && itens === null && <p className="text-muted-foreground text-sm">Carregando…</p>}
        {itens !== null && visiveis.length === 0 && (
          <EstadoVazio
            icone={Package}
            texto={
              itens.length === 0
                ? ehMaster
                  ? 'Nenhum item cadastrado. Toque em "Novo item" para começar.'
                  : 'Nenhum item cadastrado ainda.'
                : 'Nenhum item aqui.'
            }
          />
        )}
        <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
          {visiveis.map((i) => (
            <li key={i.id}>
              <CartaoItem item={i} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function CartaoItem({ item: i, className }: { item: Item; className?: string }) {
  const a = alerta(i)
  return (
    <Link
      to={`/estoque/${i.id}`}
      className={cn(
        'bg-card hover:bg-muted flex items-center gap-3 rounded-xl border px-3 py-3 transition-colors',
        className,
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{i.nome}</span>
        <span className="text-muted-foreground mt-0.5 block text-sm">
          {i.tipo.nome}
          {i.minimo !== null && ` · mínimo ${quantidadeBR(i.minimo)} ${i.unidade.sigla}`}
        </span>
        {a && (
          <Pilula tom="alerta" className="mt-1">
            <TriangleAlert className="size-3" aria-hidden />
            {a === 'negativo' ? 'Saldo negativo' : 'Abaixo do mínimo'}
          </Pilula>
        )}
      </span>
      <span className="text-right">
        <span className={cn('block text-lg font-bold tabular-nums', a && 'text-alerta')}>
          {quantidadeBR(i.saldo)}
        </span>
        <span className="text-muted-foreground text-xs">{i.unidade.sigla}</span>
      </span>
      <ChevronRight className="text-muted-foreground size-5 shrink-0" aria-hidden />
    </Link>
  )
}
