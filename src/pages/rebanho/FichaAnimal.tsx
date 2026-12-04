import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, Pencil } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { papelAtual, useSessaoLogada } from '@/app/sessao'
import { AcoesAnimal } from '@/components/rebanho/AcoesAnimal'
import { AlteracoesAnimal } from '@/components/rebanho/AlteracoesAnimal'
import { FotosAnimal } from '@/components/rebanho/FotosAnimal'
import type { Foto } from '@/lib/fotos'
import { CartaoAnimal } from '@/components/rebanho/CartaoAnimal'
import { HistoricoAnimal } from '@/components/rebanho/HistoricoAnimal'
import { ProtocolosAnimal } from '@/components/rebanho/ProtocolosAnimal'
import { protocolosDoAnimal, type ProtocoloDoAnimal } from '@/lib/lotes'
import { Pilula } from '@/components/ui/pilula'
import { Painel } from '@/components/ui/painel'
import { Baby, Camera, CirclePlus, FilePen, HeartPulse, History, Layers, Users } from 'lucide-react'
import { formatarCodigo } from '@/lib/codigo-animal'
import { diasAte, listarEventos, type Evento } from '@/lib/eventos'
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

/** Ficha do animal: identificação, dados e família, reprodução e histórico. */
export function FichaAnimal() {
  const { id } = useParams()
  const sessao = useSessaoLogada()
  const podeEditar = papelAtual(sessao) !== 'operator'
  const fazendaId = sessao.fazendaAtiva!.id
  const [rebanho, setRebanho] = useState<Animal[] | null>(null)
  const [eventos, setEventos] = useState<Evento[]>([])
  const [protocolos, setProtocolos] = useState<ProtocoloDoAnimal[]>([])
  const [erro, setErro] = useState(false)
  const [fotoPrincipal, setFotoPrincipal] = useState<Foto | null>(null)

  const carregar = useCallback(() => {
    if (!id) return
    Promise.all([listarAnimais(fazendaId), listarEventos(id)])
      .then(([animais, evs]) => {
        setRebanho(animais)
        setEventos(evs)
      })
      .catch(() => setErro(true))
    // Os protocolos de IATF são um extra: se falharem, a ficha abre do mesmo jeito.
    protocolosDoAnimal(id)
      .then(setProtocolos)
      .catch(() => setProtocolos([]))
  }, [fazendaId, id])

  useEffect(carregar, [carregar])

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
  const ultimaInseminacao = eventos.find((e) => e.tipo === 'inseminacao')
  const ultimaPesagem = eventos.find((e) => e.tipo === 'pesagem')

  return (
    <article className="max-w-3xl">
      <Voltar />

      {/* Identificação e dados num quadro só: nº de marcação em destaque, depois
          o apelido; o código do sistema fica entre os dados. */}
      <header className="bg-card mt-4 rounded-2xl border p-5">
        <div className="flex items-start gap-4">
          {fotoPrincipal && (
            <img
              src={fotoPrincipal.miniatura}
              alt={`Foto de ${rotuloAnimal(animal)}`}
              className="size-24 shrink-0 rounded-xl border object-cover sm:size-28"
            />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl leading-tight font-bold tracking-tight">
              {animal.marcacao ? `Nº ${animal.marcacao}` : (animal.nome ?? formatarCodigo(animal.codigo))}
            </h1>
            {animal.marcacao && animal.nome && <p className="mt-0.5 text-xl font-semibold">{animal.nome}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <Pilula tom={animal.situacao === 'na_fazenda' ? 'neutro' : 'destaque'}>
                {NOME_SITUACAO[animal.situacao]}
              </Pilula>
              {animal.estado && animal.situacao === 'na_fazenda' && (
                <Pilula tom={TOM_ESTADO[animal.estado]}>{NOME_ESTADO[animal.estado]}</Pilula>
              )}
              {animal.matriz && <Pilula tom="destaque">Matriz</Pilula>}
            </div>
          </div>
          {podeEditar && (
            <Link
              to={`/rebanho/${animal.id}/editar`}
              aria-label="Editar"
              className="bg-background hover:bg-muted inline-flex h-10 shrink-0 items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
            >
              <Pencil aria-hidden />
              <span className="hidden sm:inline">Editar</span>
            </Link>
          )}
        </div>

        <dl className="border-foreground/10 mt-4 grid grid-cols-2 gap-x-4 gap-y-4 border-t pt-4 sm:grid-cols-3">
          <Dado rotulo="Sexo">{NOME_SEXO[animal.sexo]}</Dado>
          <Dado rotulo="Raça">{animal.raca?.nome ?? '—'}</Dado>
          <Dado rotulo="Nascimento">
            {dataBR(animal.nascimento)}
            {animal.nascimento && (
              <span className="text-muted-foreground block text-sm">{idade(animal.nascimento)}</span>
            )}
          </Dado>
          <Dado rotulo="Proprietário">{animal.proprietario?.nome ?? '—'}</Dado>
          <Dado rotulo="Última pesagem">
            {ultimaPesagem?.peso != null ? `${ultimaPesagem.peso.toLocaleString('pt-BR')} kg` : '—'}
            {ultimaPesagem && (
              <span className="text-muted-foreground block text-sm">{dataBR(ultimaPesagem.data)}</span>
            )}
          </Dado>
          {animal.sexo === 'femea' && (
            <Dado rotulo="Média de leite">
              {animal.leite === null ? '—' : `${animal.leite.toLocaleString('pt-BR')} L/dia`}
            </Dado>
          )}
          <Dado rotulo="Matriz">{animal.matriz ? 'Sim' : 'Não'}</Dado>
          <Dado rotulo="Código do animal">
            <span className="font-mono tracking-wider">{formatarCodigo(animal.codigo)}</span>
          </Dado>
        </dl>

        {/* Família junto dos dados do animal. */}
        <section aria-labelledby="ficha-familia" className="border-foreground/10 mt-4 border-t pt-4">
          <h2 id="ficha-familia" className="flex items-center gap-1.5 text-sm font-semibold">
            <Users className="text-muted-foreground size-4" aria-hidden />
            Família
          </h2>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Parente rotulo="Mãe" desconhecido="Mãe desconhecida" animal={mae} />
            {animal.paiSemen && !pai ? (
              <div>
                <p className="text-muted-foreground mb-1 text-xs font-medium">Pai (sêmen)</p>
                <div className="bg-background flex min-h-14 items-center rounded-xl border px-4 font-medium">
                  {animal.paiSemen.codigo} — {animal.paiSemen.touro}
                </div>
              </div>
            ) : (
              <Parente rotulo="Pai" desconhecido="Pai desconhecido" animal={pai} />
            )}
          </div>
        </section>
      </header>

      <Painel icone={Camera} titulo="Fotos">
        <FotosAnimal
          animalId={animal.id}
          fazendaId={fazendaId}
          podeEditar={podeEditar}
          aoMudarPrincipal={setFotoPrincipal}
        />
      </Painel>

      {animal.sexo === 'femea' && animal.situacao === 'na_fazenda' && (
        <Painel icone={HeartPulse} tom="sucesso" titulo="Reprodução">
          <div className="bg-card rounded-xl border p-4">
            <p className="font-semibold">{animal.estado ? NOME_ESTADO[animal.estado] : '—'}</p>
            {ultimaInseminacao && animal.estado !== 'vazia' && (
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-3">
                <Dado rotulo="Última inseminação">{dataBR(ultimaInseminacao.data)}</Dado>
                {ultimaInseminacao.semen && (
                  <Dado rotulo="Sêmen">
                    {ultimaInseminacao.semen.codigo} — {ultimaInseminacao.semen.touro}
                  </Dado>
                )}
                {ultimaInseminacao.previsaoParto && (
                  <Dado rotulo="Previsão de parto">
                    {dataBR(ultimaInseminacao.previsaoParto)}
                    <span className="text-muted-foreground block">
                      {textoPrazo(diasAte(ultimaInseminacao.previsaoParto))}
                    </span>
                  </Dado>
                )}
              </dl>
            )}
          </div>
        </Painel>
      )}

      {protocolos.length > 0 && (
        <Painel icone={Layers} tom="info" titulo="Protocolos de IATF" total={protocolos.length}>
          <ProtocolosAnimal protocolos={protocolos} eventos={eventos} />
        </Painel>
      )}

      {podeEditar && (
        <Painel icone={CirclePlus} tom="info" titulo="Registrar">
          <AcoesAnimal animal={animal} fazendaId={fazendaId} aoRegistrar={carregar} />
        </Painel>
      )}

      {filhos.length > 0 && (
        <Painel icone={Baby} tom="sucesso" titulo="Crias" total={filhos.length}>
          <ul className="grid grid-cols-1 gap-2">
            {filhos.map((f) => (
              <li key={f.id}>
                <CartaoAnimal animal={f} />
              </li>
            ))}
          </ul>
        </Painel>
      )}

      <Painel icone={History} titulo="Histórico" total={eventos.length}>
        <HistoricoAnimal eventos={eventos} />
      </Painel>

      {podeEditar && (
        <Painel icone={FilePen} titulo="Alterações na ficha">
          <AlteracoesAnimal animalId={animal.id} fazendaId={fazendaId} rebanho={rebanho} />
        </Painel>
      )}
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
      <div>
        <p className="text-muted-foreground mb-1 text-xs font-medium">{rotulo}</p>
        <div className="text-muted-foreground flex min-h-14 items-center rounded-xl border border-dashed px-4 text-sm">
          {desconhecido}
        </div>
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

function textoPrazo(dias: number): string {
  if (dias === 0) return 'hoje'
  if (dias > 0) return dias === 1 ? 'amanhã' : `em ${dias} dias`
  return dias === -1 ? 'há 1 dia (atrasado)' : `há ${-dias} dias (atrasado)`
}
