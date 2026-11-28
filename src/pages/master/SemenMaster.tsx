import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Pencil, Plus, X } from 'lucide-react'
import { useSessaoLogada } from '@/app/sessao'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pilula } from '@/components/ui/pilula'
import { Select } from '@/components/ui/select'
import { listarSemen, salvarSemen, type DadosSemen, type Semen } from '@/lib/eventos'
import { dataBR, listarRacas, type Opcao } from '@/lib/rebanho'

const VAZIO: DadosSemen = {
  codigo: '',
  touro: '',
  registro: '',
  racaId: '',
  fornecedor: '',
  compra: '',
  compradas: '',
}

/** Sêmen da fazenda ativa (só o Master cadastra). Saldo = compradas − inseminações. */
export function SemenMaster() {
  const { fazendaAtiva } = useSessaoLogada()
  const fazendaId = fazendaAtiva!.id
  const [lista, setLista] = useState<Semen[] | null>(null)
  const [racas, setRacas] = useState<Opcao[]>([])
  const [editando, setEditando] = useState<Semen | 'novo' | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  const carregar = useCallback(() => {
    Promise.all([listarSemen(fazendaId), listarRacas()])
      .then(([s, r]) => {
        setLista(s)
        setRacas(r)
      })
      .catch(() => setErro('Não foi possível carregar o sêmen.'))
  }, [fazendaId])
  useEffect(carregar, [carregar])

  return (
    <div>
      <p className="text-muted-foreground mb-4 text-sm">
        Sêmen da fazenda <strong className="text-foreground">{fazendaAtiva!.nome}</strong>. Para outra
        fazenda, troque a fazenda no topo.
      </p>

      {editando ? (
        <FormSemen
          inicial={editando === 'novo' ? null : editando}
          racas={racas}
          aoFechar={() => setEditando(null)}
          aoSalvar={async (d) => {
            await salvarSemen(fazendaId, d, editando === 'novo' ? undefined : editando.id)
            setEditando(null)
            carregar()
          }}
        />
      ) : (
        <Button onClick={() => setEditando('novo')}>
          <Plus aria-hidden />
          Novo sêmen
        </Button>
      )}

      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta mt-4 rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}

      <ul className="mt-6 space-y-2">
        {lista === null && <li className="text-muted-foreground text-sm">Carregando…</li>}
        {lista?.length === 0 && (
          <li className="text-muted-foreground text-sm">Nenhum sêmen cadastrado nesta fazenda.</li>
        )}
        {lista?.map((s) => (
          <li key={s.id} className="bg-card flex flex-wrap items-center gap-3 rounded-xl border p-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {s.codigo} — {s.touro}
              </p>
              <p className="text-muted-foreground text-sm">
                {[s.racaNome, s.registro, s.fornecedor, s.compra && `compra ${dataBR(s.compra)}`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <Pilula tom={s.saldo === 0 ? 'alerta' : s.saldo <= 2 ? 'atencao' : 'sucesso'}>
              {s.saldo} de {s.compradas} {s.compradas === 1 ? 'dose' : 'doses'}
            </Pilula>
            <Button variant="ghost" size="sm" onClick={() => setEditando(s)}>
              <Pencil aria-hidden />
              Editar
            </Button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function FormSemen({
  inicial,
  racas,
  aoFechar,
  aoSalvar,
}: {
  inicial: Semen | null
  racas: Opcao[]
  aoFechar: () => void
  aoSalvar: (d: DadosSemen) => Promise<void>
}) {
  const [d, setD] = useState<DadosSemen>(
    inicial
      ? {
          codigo: inicial.codigo,
          touro: inicial.touro,
          registro: inicial.registro ?? '',
          racaId: inicial.racaId ?? '',
          fornecedor: inicial.fornecedor ?? '',
          compra: inicial.compra ?? '',
          compradas: String(inicial.compradas),
        }
      : VAZIO,
  )
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const mudar = (campo: keyof DadosSemen, valor: string) => setD((x) => ({ ...x, [campo]: valor }))

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      await aoSalvar(d)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar.')
      setEnviando(false)
    }
  }

  const usadas = inicial ? inicial.compradas - inicial.saldo : 0
  return (
    <form
      onSubmit={enviar}
      aria-label={inicial ? 'Editar sêmen' : 'Novo sêmen'}
      className="bg-card space-y-4 rounded-xl border p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">{inicial ? 'Editar sêmen' : 'Novo sêmen'}</h2>
        <Button type="button" variant="ghost" size="icon" aria-label="Fechar" onClick={aoFechar}>
          <X aria-hidden />
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo id="sm-codigo" rotulo="Código">
          <Input
            id="sm-codigo"
            maxLength={40}
            value={d.codigo}
            onChange={(e) => mudar('codigo', e.target.value)}
          />
        </Campo>
        <Campo id="sm-touro" rotulo="Touro (nome)">
          <Input
            id="sm-touro"
            maxLength={80}
            value={d.touro}
            onChange={(e) => mudar('touro', e.target.value)}
          />
        </Campo>
        <Campo id="sm-registro" rotulo="Registro do touro (opcional)">
          <Input
            id="sm-registro"
            maxLength={60}
            value={d.registro}
            onChange={(e) => mudar('registro', e.target.value)}
          />
        </Campo>
        <Campo id="sm-raca" rotulo="Raça">
          <Select id="sm-raca" value={d.racaId} onChange={(e) => mudar('racaId', e.target.value)}>
            <option value="">Não informada</option>
            {racas.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nome}
              </option>
            ))}
          </Select>
        </Campo>
        <Campo id="sm-fornecedor" rotulo="Fornecedor (opcional)">
          <Input
            id="sm-fornecedor"
            maxLength={120}
            value={d.fornecedor}
            onChange={(e) => mudar('fornecedor', e.target.value)}
          />
        </Campo>
        <Campo id="sm-compra" rotulo="Data da compra">
          <Input
            id="sm-compra"
            type="date"
            value={d.compra}
            onChange={(e) => mudar('compra', e.target.value)}
          />
        </Campo>
        <Campo id="sm-doses" rotulo="Doses compradas">
          <Input
            id="sm-doses"
            inputMode="numeric"
            value={d.compradas}
            onChange={(e) => mudar('compradas', e.target.value.replace(/\D/g, ''))}
          />
        </Campo>
      </div>
      {inicial && usadas > 0 && (
        <p className="text-muted-foreground text-sm">
          Já foram usadas {usadas} {usadas === 1 ? 'dose' : 'doses'} em inseminações.
        </p>
      )}
      {erro && (
        <p role="alert" className="bg-alerta-suave text-alerta rounded-md px-3 py-2 text-sm font-medium">
          {erro}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={enviando || !d.codigo.trim() || !d.touro.trim() || !d.compradas}>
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
