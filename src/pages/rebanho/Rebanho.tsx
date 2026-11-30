import { useEffect, useMemo, useState } from 'react'
import { Archive, ArrowLeft, ChevronRight, Plus, Search, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CabecaBoi } from '@/components/icones/CabecaBoi'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { EstadoVazio } from '@/components/ui/estado-vazio'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { normalizarCodigo } from '@/lib/codigo-animal'
import { miniaturasPrincipais } from '@/lib/fotos'
import { listarAnimais, NOME_SEXO, type Animal } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

/** Atalhos do resumo: cada um é um filtro pronto. */
const RESUMOS = [
  { chave: 'ativos', rotulo: 'Ativos', filtro: (a: Animal) => a.situacao === 'na_fazenda', cor: '' },
  {
    chave: 'matrizes',
    rotulo: 'Matrizes',
    filtro: (a: Animal) => a.situacao === 'na_fazenda' && a.matriz,
    cor: 'border-primary/40 text-primary',
  },
  {
    chave: 'prenhas',
    rotulo: 'Prenhas',
    filtro: (a: Animal) => a.situacao === 'na_fazenda' && a.estado === 'prenha',
    cor: 'border-sucesso text-sucesso',
  },
  {
    chave: 'inseminadas',
    rotulo: 'Inseminadas',
    filtro: (a: Animal) => a.situacao === 'na_fazenda' && a.estado === 'inseminada',
    cor: 'border-atencao text-atencao',
  },
  {
    chave: 'vazias',
    rotulo: 'Vazias',
    filtro: (a: Animal) => a.situacao === 'na_fazenda' && a.estado === 'vazia',
    cor: 'border-alerta text-alerta',
  },
] as const

/** Animais que saíram do rebanho: ficam numa área à parte, para consulta. */
const SAIDAS = [
  { chave: 'saidas', rotulo: 'Todos', filtro: (a: Animal) => a.situacao !== 'na_fazenda' },
  { chave: 'vendidos', rotulo: 'Vendidos', filtro: (a: Animal) => a.situacao === 'vendida' },
  { chave: 'abatidos', rotulo: 'Abatidos', filtro: (a: Animal) => a.situacao === 'abatida' },
  { chave: 'mortos', rotulo: 'Mortos', filtro: (a: Animal) => a.situacao === 'morta' },
  {
    chave: 'desaparecidos',
    rotulo: 'Desaparecidos',
    filtro: (a: Animal) => a.situacao === 'desaparecida',
  },
] as const

const TODOS_FILTROS = [...RESUMOS, ...SAIDAS]
type ChaveResumo = (typeof TODOS_FILTROS)[number]['chave']

function semAcento(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
}

export function Rebanho() {
  const sessao = useSessaoLogada()
  const fazendaId = sessao.fazendaAtiva!.id
  const podeCadastrar = papelAtual(sessao) !== 'operator'
  const [animais, setAnimais] = useState<Animal[] | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [fotos, setFotos] = useState<Map<string, string>>(new Map())
  const [params, setParams] = useSearchParams()

  const pedido = params.get('ver') as ChaveResumo | null
  const resumo: ChaveResumo = TODOS_FILTROS.some((r) => r.chave === pedido) ? pedido! : 'ativos'
  const arquivo = SAIDAS.some((r) => r.chave === resumo)
  const busca = params.get('q') ?? ''
  const sexo = params.get('sexo') ?? ''
  const dono = params.get('dono') ?? ''
  const raca = params.get('raca') ?? ''

  function mudar(chave: string, valor: string) {
    const novo = new URLSearchParams(params)
    if (valor) novo.set(chave, valor)
    else novo.delete(chave)
    setParams(novo, { replace: true })
  }

  useEffect(() => {
    let ativo = true
    listarAnimais(fazendaId)
      .then((a) => ativo && setAnimais(a))
      .catch(() => ativo && setErro('Não foi possível carregar o rebanho.'))
    // As fotos chegam depois e não travam a lista se falharem.
    miniaturasPrincipais(fazendaId)
      .then((m) => ativo && setFotos(m))
      .catch(() => undefined)
    return () => {
      ativo = false
    }
  }, [fazendaId])

  const contagens = useMemo(
    () => Object.fromEntries(TODOS_FILTROS.map((r) => [r.chave, animais?.filter(r.filtro).length ?? 0])),
    [animais],
  )

  const proprietarios = useMemo(() => opcoesUnicas(animais, (a) => a.proprietario), [animais])
  const racas = useMemo(() => opcoesUnicas(animais, (a) => a.raca), [animais])

  const filtrados = useMemo(() => {
    if (!animais) return []
    const filtroResumo = TODOS_FILTROS.find((r) => r.chave === resumo)!.filtro
    const termo = semAcento(busca.trim())
    const termoCodigo = normalizarCodigo(busca)
    return animais.filter(
      (a) =>
        filtroResumo(a) &&
        (!sexo || a.sexo === sexo) &&
        (!dono || a.proprietario?.id === dono) &&
        (!raca || a.raca?.id === raca) &&
        (!termo ||
          a.codigo.includes(termoCodigo) ||
          semAcento(a.marcacao ?? '').includes(termo) ||
          semAcento(a.nome ?? '').includes(termo)),
    )
  }, [animais, resumo, busca, sexo, dono, raca])

  const temFiltro = Boolean(busca || sexo || dono || raca)

  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight md:text-3xl">Rebanho</h1>
        {podeCadastrar && (
          <Link
            to="/rebanho/novo"
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 items-center gap-2 rounded-md px-4 text-sm font-medium [&_svg]:size-4"
          >
            <Plus aria-hidden />
            Cadastrar animal
          </Link>
        )}
      </div>

      {arquivo ? (
        /* Área à parte: animais que saíram do rebanho (consulta) */
        <div className="mt-6">
          <button
            type="button"
            onClick={() => mudar('ver', '')}
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Voltar ao rebanho ativo
          </button>
          <h2 className="mt-2 text-lg font-semibold">Saíram do rebanho</h2>
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Situação">
            {SAIDAS.map((r) => (
              <button
                key={r.chave}
                type="button"
                aria-pressed={resumo === r.chave}
                onClick={() => mudar('ver', r.chave)}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors',
                  resumo === r.chave
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card hover:bg-muted',
                )}
              >
                {r.rotulo}
                <span className="tabular-nums opacity-80">{contagens[r.chave]}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* Resumo: cada cartão filtra a lista */}
          <div className="mt-6 grid grid-cols-5 gap-1.5 sm:gap-2">
            {RESUMOS.map((r) => (
              <button
                key={r.chave}
                type="button"
                aria-pressed={resumo === r.chave}
                onClick={() => mudar('ver', r.chave === 'ativos' ? '' : r.chave)}
                className={cn(
                  'bg-card flex flex-col items-center rounded-xl border-2 px-1 py-2.5 transition-colors',
                  resumo === r.chave
                    ? 'border-primary bg-accent'
                    : cn('hover:bg-muted', r.cor ? r.cor.split(' ')[0] : 'border-border'),
                )}
              >
                <span className={cn('text-2xl font-bold tabular-nums', r.cor.split(' ')[1])}>
                  {contagens[r.chave]}
                </span>
                <span className="text-[0.625rem] font-medium tracking-tight sm:text-xs sm:tracking-normal">
                  {r.rotulo}
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => mudar('ver', 'saidas')}
            className="text-muted-foreground hover:text-foreground mt-3 inline-flex items-center gap-1 text-sm"
          >
            <Archive className="size-4" aria-hidden />
            Vendidos, mortos e desaparecidos ({contagens.saidas})
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </>
      )}

      {/* Busca e filtros */}
      <div className="mt-6 space-y-3">
        <div className="relative">
          <Search
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Buscar por código, marcação ou nome"
            placeholder="Buscar por código, marcação ou nome"
            className="pl-10"
            value={busca}
            onChange={(e) => mudar('q', e.target.value)}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Select
            aria-label="Sexo"
            className="h-11 text-sm"
            value={sexo}
            onChange={(e) => mudar('sexo', e.target.value)}
          >
            <option value="">Sexo</option>
            <option value="femea">{NOME_SEXO.femea}</option>
            <option value="macho">{NOME_SEXO.macho}</option>
          </Select>
          <Select
            aria-label="Proprietário"
            className="h-11 text-sm"
            value={dono}
            onChange={(e) => mudar('dono', e.target.value)}
          >
            <option value="">Dono</option>
            {proprietarios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Raça"
            className="h-11 text-sm"
            value={raca}
            onChange={(e) => mudar('raca', e.target.value)}
          >
            <option value="">Raça</option>
            {racas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Lista */}
      <div className="mt-6 mb-3 flex items-center justify-between gap-2">
        <h2 className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          {arquivo && resumo === 'saidas'
            ? 'Saíram do rebanho'
            : TODOS_FILTROS.find((r) => r.chave === resumo)?.rotulo}
          <span className="bg-muted text-foreground ml-2 rounded-full px-2 py-0.5 tabular-nums">
            {filtrados.length}
          </span>
        </h2>
        {temFiltro && (
          <button
            type="button"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
            onClick={() => setParams(resumo === 'ativos' ? {} : { ver: resumo }, { replace: true })}
          >
            <X className="size-4" aria-hidden />
            Limpar filtros
          </button>
        )}
      </div>

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      {!erro && animais === null && <p className="text-muted-foreground text-sm">Carregando…</p>}
      {animais !== null && filtrados.length === 0 && (
        <EstadoVazio
          icone={CabecaBoi}
          texto={
            animais.length === 0
              ? 'Nenhum animal cadastrado ainda.'
              : 'Nenhum animal encontrado com estes filtros.'
          }
        />
      )}
      <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {filtrados.map((a) => (
          <li key={a.id}>
            <CartaoAnimal animal={a} foto={fotos.get(a.id)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function opcoesUnicas(animais: Animal[] | null, pegar: (a: Animal) => { id: string; nome: string } | null) {
  const mapa = new Map<string, string>()
  animais?.forEach((a) => {
    const o = pegar(a)
    if (o) mapa.set(o.id, o.nome)
  })
  return [...mapa].map(([id, nome]) => ({ id, nome })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}
