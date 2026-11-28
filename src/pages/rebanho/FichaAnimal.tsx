import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { Pilula } from '@/components/ui/pilula'
import { Secao } from '@/components/ui/secao'
import { formatarCodigo } from '@/lib/codigo-animal'
import {
  dataBR,
  idade,
  listarAnimais,
  NOME_ESTADO,
  NOME_SEXO,
  NOME_SITUACAO,
  rotuloAnimal,
  type Animal,
} from '@/lib/rebanho'

const TOM_ESTADO = { prenha: 'sucesso', inseminada: 'atencao', vazia: 'alerta' } as const

/** Ficha do animal: identificação, dados e família. */
export function FichaAnimal() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const podeEditar = papelAtual(sessao) !== 'operator'
  const [rebanho, setRebanho] = useState<Animal[] | null>(null)
  const [erro, setErro] = useState(false)

  useEffect(() => {
    listarAnimais(sessao.fazendaAtiva!.id)
      .then(setRebanho)
      .catch(() => setErro(true))
  }, [sessao.fazendaAtiva])

  if (erro) return <p role="alert">Não foi possível carregar o animal.</p>
  if (!rebanho) return <p className="text-muted-foreground text-sm">Carregando…</p>

  const animal = rebanho.find((a) => a.id === id)
  if (!animal) {
    return (
      <div>
        <Voltar />
        <p className="mt-6">Animal não encontrado nesta fazenda.</p>
      </div>
    )
  }

  const mae = rebanho.find((a) => a.id === animal.maeId)
  const pai = rebanho.find((a) => a.id === animal.paiId)
  const filhos = rebanho.filter((a) => a.maeId === animal.id || a.paiId === animal.id)

  return (
    <article className="max-w-3xl">
      <Voltar />

      <header className="bg-card mt-4 rounded-2xl border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
              Código do Animal
            </p>
            <p className="font-mono text-3xl font-bold tracking-wider">{formatarCodigo(animal.codigo)}</p>
            <h1 className="mt-1 text-xl font-semibold">
              {rotuloAnimal(animal)}
              {animal.nome && animal.marcacao && (
                <span className="text-muted-foreground ml-2 text-base font-normal">Nº {animal.marcacao}</span>
              )}
            </h1>
          </div>
          {podeEditar && (
            <Link
              to={`/rebanho/${animal.id}/editar`}
              className="bg-background hover:bg-muted inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
            >
              <Pencil aria-hidden />
              Editar
            </Link>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Pilula tom={animal.situacao === 'na_fazenda' ? 'neutro' : 'destaque'}>
            {NOME_SITUACAO[animal.situacao]}
          </Pilula>
          {animal.estado && animal.situacao === 'na_fazenda' && (
            <Pilula tom={TOM_ESTADO[animal.estado]}>{NOME_ESTADO[animal.estado]}</Pilula>
          )}
        </div>
      </header>

      <Secao titulo="Dados">
        <dl className="bg-card grid grid-cols-2 gap-x-4 gap-y-4 rounded-xl border p-4 sm:grid-cols-3">
          <Dado rotulo="Sexo">{NOME_SEXO[animal.sexo]}</Dado>
          <Dado rotulo="Raça">{animal.raca?.nome ?? '—'}</Dado>
          <Dado rotulo="Proprietário">{animal.proprietario?.nome ?? '—'}</Dado>
          <Dado rotulo="Nascimento">
            {dataBR(animal.nascimento)}
            {animal.nascimento && (
              <span className="text-muted-foreground block text-sm">{idade(animal.nascimento)}</span>
            )}
          </Dado>
          <Dado rotulo="Número de marcação">{animal.marcacao ?? '—'}</Dado>
          {animal.sexo === 'femea' && (
            <Dado rotulo="Média de leite">
              {animal.leite === null ? '—' : `${animal.leite.toLocaleString('pt-BR')} L/dia`}
            </Dado>
          )}
        </dl>
      </Secao>

      <Secao titulo="Família">
        <div className="space-y-2">
          <Parente rotulo="Mãe" desconhecido="Mãe desconhecida" animal={mae} />
          <Parente rotulo="Pai" desconhecido="Pai desconhecido" animal={pai} />
        </div>
      </Secao>

      {filhos.length > 0 && (
        <Secao titulo="Crias" total={filhos.length}>
          <ul className="grid grid-cols-1 gap-2">
            {filhos.map((f) => (
              <li key={f.id}>
                <CartaoAnimal animal={f} />
              </li>
            ))}
          </ul>
        </Secao>
      )}

      <p className="text-muted-foreground mt-10 text-sm">
        Em breve nesta ficha: situação, reprodução e observações (Etapa 7B); pesagens, medicações, fotos e
        histórico de alterações (Etapa 7C).
      </p>
    </article>
  )
}

function Voltar() {
  return (
    <Link
      to="/rebanho"
      className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
    >
      <ArrowLeft className="size-4" aria-hidden />
      Rebanho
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

function Parente({
  rotulo,
  desconhecido,
  animal,
}: {
  rotulo: string
  desconhecido: string
  animal: Animal | undefined
}) {
  if (!animal) {
    return (
      <div className="bg-card text-muted-foreground flex min-h-14 items-center rounded-xl border border-dashed px-4 text-sm">
        {desconhecido}
      </div>
    )
  }
  return (
    <div>
      <p className="text-muted-foreground mb-1 text-xs font-medium">{rotulo}</p>
      <CartaoAnimal animal={animal} />
    </div>
  )
}
