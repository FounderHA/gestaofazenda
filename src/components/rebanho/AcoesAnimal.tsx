import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Baby, Flag, MessageSquarePlus, Pill, Scale, Stethoscope, Syringe, X } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { listarMedicamentos, type Item } from '@/lib/estoque'
import { listarSemen, registrarEvento, type NovoEvento, type Semen } from '@/lib/eventos'
import { listarInseminadores, type Inseminador } from '@/lib/reproducao'
import { NOME_SITUACAO, type Animal, type Situacao } from '@/lib/rebanho'
import { cn } from '@/lib/utils'

type Acao = 'situacao' | 'inseminacao' | 'diagnostico' | 'observacao' | 'pesagem' | 'medicacao'

function hojeISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Para onde a situação pode mudar a partir da atual. */
function destinosPossiveis(atual: Situacao): Situacao[] {
  if (atual === 'na_fazenda') return ['vendida', 'morta', 'desaparecida', 'abatida']
  if (atual === 'desaparecida') return ['na_fazenda']
  return []
}

/** Botões de lançamento na ficha (Admin/Master) e o formulário de cada um. */
export function AcoesAnimal({
  animal,
  fazendaId,
  aoRegistrar,
}: {
  animal: Animal
  fazendaId: string
  aoRegistrar: () => void
}) {
  const [aberta, setAberta] = useState<Acao | null>(null)
  const ativa = animal.situacao === 'na_fazenda'
  const femea = animal.sexo === 'femea'
  const destinos = destinosPossiveis(animal.situacao)

  async function salvar(evento: NovoEvento) {
    await registrarEvento(fazendaId, animal.id, evento)
    setAberta(null)
    aoRegistrar()
  }

  return (
    <div>
      {!aberta && (
        <div className="flex flex-wrap gap-2">
          {femea && ativa && animal.estado !== 'prenha' && (
            <BotaoAcao icone={Syringe} onClick={() => setAberta('inseminacao')}>
              Inseminação
            </BotaoAcao>
          )}
          {femea && ativa && (animal.estado === 'inseminada' || animal.estado === 'prenha') && (
            <BotaoAcao icone={Stethoscope} onClick={() => setAberta('diagnostico')}>
              Diagnóstico
            </BotaoAcao>
          )}
          {femea && ativa && animal.estado === 'prenha' && (
            <Link
              to={`/rebanho/novo?mae=${animal.id}`}
              className="bg-background hover:bg-muted inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-medium [&_svg]:size-4"
            >
              <Baby aria-hidden />
              Registrar parto
            </Link>
          )}
          {destinos.length > 0 && (
            <BotaoAcao icone={Flag} onClick={() => setAberta('situacao')}>
              Mudar situação
            </BotaoAcao>
          )}
          {ativa && (
            <BotaoAcao icone={Scale} onClick={() => setAberta('pesagem')}>
              Pesagem
            </BotaoAcao>
          )}
          {ativa && (
            <BotaoAcao icone={Pill} onClick={() => setAberta('medicacao')}>
              Medicação
            </BotaoAcao>
          )}
          <BotaoAcao icone={MessageSquarePlus} onClick={() => setAberta('observacao')}>
            Observação
          </BotaoAcao>
        </div>
      )}

      {aberta === 'inseminacao' && (
        <FormInseminacao fazendaId={fazendaId} aoSalvar={salvar} aoFechar={() => setAberta(null)} />
      )}
      {aberta === 'diagnostico' && <FormDiagnostico aoSalvar={salvar} aoFechar={() => setAberta(null)} />}
      {aberta === 'situacao' && (
        <FormSituacao destinos={destinos} aoSalvar={salvar} aoFechar={() => setAberta(null)} />
      )}
      {aberta === 'observacao' && <FormObservacao aoSalvar={salvar} aoFechar={() => setAberta(null)} />}
      {aberta === 'pesagem' && <FormPesagem aoSalvar={salvar} aoFechar={() => setAberta(null)} />}
      {aberta === 'medicacao' && (
        <FormMedicacao fazendaId={fazendaId} aoSalvar={salvar} aoFechar={() => setAberta(null)} />
      )}
    </div>
  )
}

function BotaoAcao({
  icone: Icone,
  onClick,
  children,
}: {
  icone: typeof Flag
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Button variant="outline" size="sm" className="h-10" onClick={onClick}>
      <Icone aria-hidden />
      {children}
    </Button>
  )
}

type Salvar = (e: NovoEvento) => Promise<void>

/** Moldura comum dos formulários: título, data, observação, erro e botões. */
function Moldura({
  titulo,
  aoFechar,
  aoEnviar,
  podeEnviar = true,
  children,
}: {
  titulo: string
  aoFechar: () => void
  aoEnviar: () => Promise<void>
  podeEnviar?: boolean
  children: ReactNode
}) {
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await aoEnviar()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} aria-label={titulo} className="bg-card space-y-4 rounded-xl border p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">{titulo}</h3>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      {children}
      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !podeEnviar}>
          {enviando ? 'Salvando…' : 'Salvar'}
        </Button>
        <Button type="button" variant="ghost" onClick={aoFechar}>
          Cancelar
        </Button>
      </div>
    </form>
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

function CampoData({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <Campo id="ev-data" rotulo="Data">
      <Input id="ev-data" type="date" max={hojeISO()} value={valor} onChange={(e) => mudar(e.target.value)} />
    </Campo>
  )
}

function CampoObs({
  valor,
  mudar,
  rotulo = 'Observação (opcional)',
}: {
  valor: string
  mudar: (v: string) => void
  rotulo?: string
}) {
  return (
    <Campo id="ev-obs" rotulo={rotulo}>
      <textarea
        id="ev-obs"
        rows={3}
        maxLength={2000}
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        className="bg-background focus-visible:ring-ring w-full rounded-md border px-3 py-2 text-base outline-none focus-visible:ring-2"
      />
    </Campo>
  )
}

function FormInseminacao({
  fazendaId,
  aoSalvar,
  aoFechar,
}: {
  fazendaId: string
  aoSalvar: Salvar
  aoFechar: () => void
}) {
  const [data, setData] = useState(hojeISO)
  const [semenId, setSemenId] = useState('')
  const [inseminador, setInseminador] = useState('')
  const [obs, setObs] = useState('')
  const [semens, setSemens] = useState<Semen[] | null>(null)
  const [inseminadores, setInseminadores] = useState<Inseminador[] | null>(null)

  useEffect(() => {
    listarSemen(fazendaId)
      .then(setSemens)
      .catch(() => setSemens([]))
    listarInseminadores(fazendaId)
      .then(setInseminadores)
      .catch(() => setInseminadores([]))
  }, [fazendaId])

  const comDoses = semens?.filter((s) => s.saldo > 0) ?? []

  return (
    <Moldura
      titulo="Registrar inseminação"
      aoFechar={aoFechar}
      podeEnviar={Boolean(semenId && data)}
      aoEnviar={() => aoSalvar({ tipo: 'inseminacao', data, semenId, inseminador, obs })}
    >
      <CampoData valor={data} mudar={setData} />
      <Campo id="ev-semen" rotulo="Sêmen">
        <Select id="ev-semen" value={semenId} onChange={(e) => setSemenId(e.target.value)}>
          <option value="">{semens === null ? 'Carregando…' : 'Escolha o sêmen'}</option>
          {comDoses.map((s) => (
            <option key={s.id} value={s.id}>
              {s.codigo} — {s.touro} ({s.saldo} {s.saldo === 1 ? 'dose' : 'doses'})
            </option>
          ))}
        </Select>
      </Campo>
      {semens !== null && comDoses.length === 0 && (
        <p className="text-muted-foreground text-sm">
          Nenhum sêmen com doses. O Master cadastra no Painel do Master → Sêmen.
        </p>
      )}
      <Campo id="ev-inseminador" rotulo="Inseminador (opcional)">
        <Select id="ev-inseminador" value={inseminador} onChange={(e) => setInseminador(e.target.value)}>
          <option value="">{inseminadores === null ? 'Carregando…' : 'Não informado'}</option>
          {inseminadores?.map((i) => (
            <option key={i.id} value={i.nome}>
              {i.nome}
            </option>
          ))}
        </Select>
      </Campo>
      {inseminadores !== null && inseminadores.length === 0 && (
        <p className="text-muted-foreground text-sm">
          Nenhum inseminador cadastrado. O Master cadastra no Painel do Master → Inseminadores.
        </p>
      )}
      <p className="text-muted-foreground text-sm">
        A previsão de parto é calculada: data + 283 dias. Desconta 1 dose do sêmen.
      </p>
      <CampoObs valor={obs} mudar={setObs} />
    </Moldura>
  )
}

function FormDiagnostico({ aoSalvar, aoFechar }: { aoSalvar: Salvar; aoFechar: () => void }) {
  const [data, setData] = useState(hojeISO)
  const [prenhe, setPrenhe] = useState<boolean | null>(null)
  const [obs, setObs] = useState('')
  return (
    <Moldura
      titulo="Diagnóstico de prenhez"
      aoFechar={aoFechar}
      podeEnviar={prenhe !== null}
      aoEnviar={() => aoSalvar({ tipo: 'diagnostico', data, prenhe: prenhe!, obs })}
    >
      <CampoData valor={data} mudar={setData} />
      <fieldset>
        <legend className="text-sm font-medium">Resultado</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-2">
          {[
            { v: true, rotulo: 'Positivo (prenha)' },
            { v: false, rotulo: 'Negativo (vazia)' },
          ].map((o) => (
            <label
              key={String(o.v)}
              className={cn(
                'has-focus-visible:ring-ring flex h-12 cursor-pointer items-center justify-center rounded-md border text-sm font-medium has-focus-visible:ring-2',
                prenhe === o.v ? 'border-primary bg-accent' : 'hover:bg-muted',
              )}
            >
              <input
                type="radio"
                name="resultado"
                aria-label={o.rotulo}
                className="sr-only"
                checked={prenhe === o.v}
                onChange={() => setPrenhe(o.v)}
              />
              {o.rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <CampoObs valor={obs} mudar={setObs} />
    </Moldura>
  )
}

function FormSituacao({
  destinos,
  aoSalvar,
  aoFechar,
}: {
  destinos: Situacao[]
  aoSalvar: Salvar
  aoFechar: () => void
}) {
  const [data, setData] = useState(hojeISO)
  const [nova, setNova] = useState<Situacao | ''>(destinos.length === 1 ? destinos[0] : '')
  const [comprador, setComprador] = useState('')
  const [peso, setPeso] = useState('')
  const [valor, setValor] = useState('')
  const [causa, setCausa] = useState('')
  const [obs, setObs] = useState('')
  const decimal = (v: string) => v.replace(/[^0-9.,]/g, '')

  return (
    <Moldura
      titulo="Mudar situação"
      aoFechar={aoFechar}
      podeEnviar={Boolean(nova)}
      aoEnviar={() =>
        aoSalvar({
          tipo: 'situacao',
          data,
          novaSituacao: nova as Situacao,
          comprador,
          peso,
          valor,
          causa,
          obs,
        })
      }
    >
      <Campo id="ev-situacao" rotulo="Nova situação">
        <Select id="ev-situacao" value={nova} onChange={(e) => setNova(e.target.value as Situacao)}>
          <option value="">Escolha</option>
          {destinos.map((d) => (
            <option key={d} value={d}>
              {NOME_SITUACAO[d]}
            </option>
          ))}
        </Select>
      </Campo>
      <CampoData valor={data} mudar={setData} />
      {nova === 'vendida' && (
        <>
          <Campo id="ev-comprador" rotulo="Comprador">
            <Input
              id="ev-comprador"
              maxLength={120}
              value={comprador}
              onChange={(e) => setComprador(e.target.value)}
            />
          </Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo id="ev-peso" rotulo="Peso (kg)">
              <Input
                id="ev-peso"
                inputMode="decimal"
                value={peso}
                onChange={(e) => setPeso(decimal(e.target.value))}
              />
            </Campo>
            <Campo id="ev-valor" rotulo="Valor (R$)">
              <Input
                id="ev-valor"
                inputMode="decimal"
                placeholder="Ex.: 4.200,00"
                value={valor}
                onChange={(e) => setValor(decimal(e.target.value))}
              />
            </Campo>
          </div>
        </>
      )}
      {nova === 'morta' && (
        <Campo id="ev-causa" rotulo="Causa">
          <Input id="ev-causa" maxLength={200} value={causa} onChange={(e) => setCausa(e.target.value)} />
        </Campo>
      )}
      {nova && nova !== 'na_fazenda' && nova !== 'desaparecida' && (
        <p className="text-muted-foreground text-sm">
          Atenção: depois de {NOME_SITUACAO[nova].toLowerCase()}, a situação não muda mais.
        </p>
      )}
      <CampoObs valor={obs} mudar={setObs} />
    </Moldura>
  )
}

function FormObservacao({ aoSalvar, aoFechar }: { aoSalvar: Salvar; aoFechar: () => void }) {
  const [data, setData] = useState(hojeISO)
  const [obs, setObs] = useState('')
  return (
    <Moldura
      titulo="Nova observação"
      aoFechar={aoFechar}
      podeEnviar={obs.trim().length > 0}
      aoEnviar={() => aoSalvar({ tipo: 'observacao', data, obs })}
    >
      <CampoData valor={data} mudar={setData} />
      <CampoObs valor={obs} mudar={setObs} rotulo="Observação" />
    </Moldura>
  )
}

function FormPesagem({ aoSalvar, aoFechar }: { aoSalvar: Salvar; aoFechar: () => void }) {
  const [data, setData] = useState(hojeISO)
  const [peso, setPeso] = useState('')
  const [obs, setObs] = useState('')
  return (
    <Moldura
      titulo="Registrar pesagem"
      aoFechar={aoFechar}
      podeEnviar={peso.trim().length > 0}
      aoEnviar={() => aoSalvar({ tipo: 'pesagem', data, peso, obs })}
    >
      <CampoData valor={data} mudar={setData} />
      <Campo id="ev-peso-kg" rotulo="Peso (kg)">
        <Input
          id="ev-peso-kg"
          inputMode="decimal"
          placeholder="Ex.: 432,5"
          value={peso}
          onChange={(e) => setPeso(e.target.value.replace(/[^0-9.,]/g, ''))}
        />
      </Campo>
      <CampoObs valor={obs} mudar={setObs} />
    </Moldura>
  )
}

const OUTRO = 'outro'

function FormMedicacao({
  fazendaId,
  aoSalvar,
  aoFechar,
}: {
  fazendaId: string
  aoSalvar: Salvar
  aoFechar: () => void
}) {
  const [data, setData] = useState(hojeISO)
  const [remedios, setRemedios] = useState<Item[] | null>(null)
  const [escolha, setEscolha] = useState('')
  const [medicamento, setMedicamento] = useState('')
  const [dose, setDose] = useState('')
  const [obs, setObs] = useState('')

  useEffect(() => {
    listarMedicamentos(fazendaId)
      .then((l) => {
        setRemedios(l)
        if (l.length === 0) setEscolha(OUTRO)
      })
      .catch(() => {
        setRemedios([])
        setEscolha(OUTRO)
      })
  }, [fazendaId])

  const item = remedios?.find((r) => r.id === escolha)
  const nome = item ? item.nome : escolha === OUTRO ? medicamento : ''
  return (
    <Moldura
      titulo="Registrar medicação"
      aoFechar={aoFechar}
      podeEnviar={nome.trim().length > 0}
      aoEnviar={() =>
        aoSalvar({ tipo: 'medicacao', data, medicamento: nome, itemEstoqueId: item?.id, dose, obs })
      }
    >
      <CampoData valor={data} mudar={setData} />
      {remedios && remedios.length > 0 && (
        <Campo id="ev-remedio" rotulo="Medicamento">
          <Select id="ev-remedio" value={escolha} onChange={(e) => setEscolha(e.target.value)}>
            <option value="">Escolha…</option>
            {remedios.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
            <option value={OUTRO}>Outro (fora do estoque)</option>
          </Select>
        </Campo>
      )}
      {escolha === OUTRO && (
        <Campo id="ev-medicamento" rotulo={remedios?.length ? 'Nome do medicamento' : 'Medicamento'}>
          <Input
            id="ev-medicamento"
            maxLength={120}
            value={medicamento}
            onChange={(e) => setMedicamento(e.target.value)}
          />
        </Campo>
      )}
      <Campo id="ev-dose" rotulo="Dose (opcional)">
        <Input
          id="ev-dose"
          maxLength={60}
          placeholder="Ex.: 10 ml"
          value={dose}
          onChange={(e) => setDose(e.target.value)}
        />
      </Campo>
      <p className="text-muted-foreground text-sm">
        Não desconta do estoque: lance a saída do remédio na aba Estoque.
      </p>
      <CampoObs valor={obs} mudar={setObs} />
    </Moldura>
  )
}
